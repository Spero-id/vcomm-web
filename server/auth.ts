import express, { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import bcrypt from 'bcryptjs';
import connectPg from 'connect-pg-simple';
import crypto from 'crypto';
import { storage } from './storage';
import { loginSchema, registerUserSchema } from '@shared/schema';

declare module 'express-session' {
  interface SessionData {
    user?: any;
  }
}

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: true,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  
  return session({
    secret: process.env.SESSION_SECRET || 'vcomm-military-secret-key',
    store: sessionStore,
    resave: false, // Don't save session if unmodified
    saveUninitialized: false, // Don't create session until something stored
    // Custom session ID from header for mobile app
    genid: (req) => {
      // Use session token from header if available (mobile app)
      const sessionToken = req.headers['x-session-token'];
      if (sessionToken && typeof sessionToken === 'string') {
        console.log('[Session] Using session token from header:', sessionToken);
        return sessionToken;
      }
      // Otherwise generate new session ID
      const newId = crypto.randomBytes(16).toString('hex');
      console.log('[Session] Generated new session ID:', newId);
      return newId;
    },
    cookie: {
      httpOnly: false, // Allow JavaScript access for mobile app
      maxAge: sessionTtl,
      // Disable secure for HTTP development and mobile app
      secure: false,
      // Disable sameSite for mobile app compatibility
      sameSite: false,
      path: '/'
    },
  });
}

export const isAuthenticated = (req: Request, res: Response, next: NextFunction) => {
  console.log("Checking authentication:");
  console.log("  Session ID:", req.sessionID);
  console.log("  Session:", req.session);
  console.log("  Session user:", req.session?.user);
  console.log("  Cookies:", req.headers.cookie);
  console.log("  X-Session-Token header:", req.headers['x-session-token']);
  
  // Check for session token in header (for mobile app)
  const sessionTokenFromHeader = req.headers['x-session-token'] as string;
  if (sessionTokenFromHeader && !req.session?.user) {
    console.log("  Attempting to load session from header token:", sessionTokenFromHeader);
    
    // Manually load session using the token from header
    const sessionStore = (req.sessionStore as any);
    sessionStore.get(sessionTokenFromHeader, (err: any, sessionData: any) => {
      if (err) {
        console.error("  Error loading session from token:", err);
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      if (!sessionData || !sessionData.user) {
        console.log("  No user found in session data for token");
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      console.log("  Session loaded from token, user:", sessionData.user);
      // Attach session data to request
      req.session.user = sessionData.user;
      req.sessionID = sessionTokenFromHeader;
      next();
    });
    return;
  }
  
  // Force reload session from store
  if (req.session && !req.session.user) {
    console.log("  Session exists but no user, trying to reload...");
    req.session.reload((err) => {
      if (err) {
        console.error("  Session reload error:", err);
        return res.status(401).json({ message: "Unauthorized" });
      }
      console.log("  Session reloaded, user:", req.session.user);
      if (!req.session || !req.session.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      next();
    });
    return;
  }
  
  if (!req.session || !req.session.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
};

export async function setupAuth(app: express.Express) {
  // Use session middleware
  app.use(getSession());
  
  // Register route
  app.post('/api/auth/register', async (req, res) => {
    try {
      const parseResult = registerUserSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: "Invalid registration data",
          errors: parseResult.error.format()
        });
      }
      
      // Check if callsign already exists
      const existingUserByCallsign = await storage.getUserByCallsign(parseResult.data.callsign);
      if (existingUserByCallsign) {
        return res.status(400).json({ message: "Call sign already taken" });
      }
      
      // Check if NRP already exists
      if (parseResult.data.nrp) {
        const existingUserByNrp = await storage.getUserByNrp(parseResult.data.nrp);
        if (existingUserByNrp) {
          return res.status(400).json({ message: "NRP/ID already registered" });
        }
      }
      
      // Hash password
      const hashedPassword = await bcrypt.hash(parseResult.data.password, 10);
      
      // Create user
      const userData = {
        ...parseResult.data,
        password: hashedPassword,
        status: 'offline'
      };
      
      const user = await storage.createUser(userData);
      
      // Store user in session (auto login)
      req.session.user = {
        id: user.id,
        callsign: user.callsign,
        rank: user.rank,
        branch: user.branch
      };
      
      // Force session save for mobile app compatibility
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) {
            console.error('Session save error:', err);
            reject(err);
          } else {
            console.log('Registration: Session saved. Session ID:', req.sessionID);
            resolve();
          }
        });
      });
      
      // Send session token in response header for mobile app
      res.setHeader('X-Session-Token', req.sessionID);
      console.log('Sending session token to client:', req.sessionID);
      
      // Return user without password
      const { password, ...userWithoutPassword } = user;
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ message: "Failed to register" });
    }
  });
  
  // Login route
  app.post('/api/auth/login', async (req, res) => {
    try {
      const parseResult = loginSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: "Invalid login data",
          errors: parseResult.error.format()
        });
      }
      
      const { callsign, password } = parseResult.data;
      
      // Find user by callsign
      const user = await storage.getUserByCallsign(callsign);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      // Verify password
      const passwordMatch = await bcrypt.compare(password, user.password);
      if (!passwordMatch) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      // Store user in session
      req.session.user = {
        id: user.id,
        callsign: user.callsign,
        rank: user.rank,
        branch: user.branch
      };
      
      // Force session save for mobile app compatibility
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) {
            console.error('Session save error:', err);
            reject(err);
          } else {
            console.log('Session saved successfully. Session ID:', req.sessionID);
            console.log('Session user:', req.session.user);
            resolve();
          }
        });
      });
      
      // Update user status to online
      await storage.updateUserStatus(user.id, 'online');
      
      // Return user without password
      const { password: _, ...userWithoutPassword } = user;
      
      // Send session token in response header for mobile app
      res.setHeader('X-Session-Token', req.sessionID);
      console.log('Sending session token to client:', req.sessionID);
      
      // Check if user is super admin for redirect
      if (user.role === 'super_admin') {
        res.json({ 
          ...userWithoutPassword, 
          redirectTo: '/superadmin' 
        });
      } else {
        res.json(userWithoutPassword);
      }
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ message: "Failed to login" });
    }
  });
  
  // Get current user
  app.get('/api/auth/user', isAuthenticated, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.user.id);
      if (!user) {
        req.session.destroy(() => {});
        return res.status(401).json({ message: "User not found" });
      }
      
      // Return user without password
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error('Get user error:', error);
      res.status(500).json({ message: "Failed to get user" });
    }
  });
  
  // Logout route
  app.post('/api/auth/logout', isAuthenticated, async (req, res) => {
    try {
      // Update user status to offline
      await storage.updateUserStatus(req.session.user.id, 'offline');
      
      // Destroy session
      req.session.destroy(() => {
        res.json({ message: "Logged out successfully" });
      });
    } catch (error) {
      console.error('Logout error:', error);
      res.status(500).json({ message: "Failed to logout" });
    }
  });
}