import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { User } from "@shared/schema";
import { useToast } from "./use-toast";
import { useLocation } from "wouter";
import { apiFetch, apiRequest } from "../lib/api-client";

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

/**
 * Hook untuk menangani autentikasi pengguna
 */
export function useAuth(): AuthState & {
  logout: () => Promise<void>;
  login: (callsign: string, password: string) => Promise<User>;
} {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);

  const { data: user, isLoading: isQueryLoading, refetch } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    retry: false,
    staleTime: 0, // Tidak menyimpan cache, selalu fetch baru
    gcTime: 0,
    refetchOnWindowFocus: true // Refresh data ketika window aktif kembali
  });

  // Memperbarui status loading global
  useEffect(() => {
    if (!isQueryLoading) {
      setIsLoading(false);
    }
  }, [isQueryLoading]);

  // Fungsi untuk login
  const login = async (callsign: string, password: string): Promise<User> => {
    try {
      const response = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ callsign, password }),
      });

      console.log('[Auth] Response received, status:', response.status);
      console.log('[Auth] Response headers:', response.headers);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Login gagal");
      }

      // Get session token from response header
      const sessionToken = response.headers.get('X-Session-Token');
      console.log('[Auth] Session token from header:', sessionToken);
      
      if (sessionToken) {
        localStorage.setItem('vcomm_session_token', sessionToken);
        console.log('[Auth] Session token saved:', sessionToken);
      } else {
        console.warn('[Auth] No session token in response headers');
        // Log all headers for debugging
        response.headers.forEach((value, key) => {
          console.log(`[Auth] Header: ${key} = ${value}`);
        });
      }

      const userData = await response.json();
      console.log("Login berhasil, data user:", userData);
      
      // Refresh user data dalam cache
      queryClient.setQueryData(["/api/auth/user"], userData);
      
      // Paksa refresh data user
      await refetch();
      
      // Return user data
      return userData;
    } catch (error: any) {
      console.error("Login error:", error);
      throw error;
    }
  };

  const [, setLocation] = useLocation();

  // Fungsi untuk logout
  const logout = async (): Promise<void> => {
    try {
      await apiRequest("/api/auth/logout", {
        method: "POST",
      });

      // Clear session token
      localStorage.removeItem('vcomm_session_token');
      console.log('[Auth] Session token cleared');

      // Clear query cache
      queryClient.clear();
      
      // Set user data to null
      queryClient.setQueryData(["/api/auth/user"], null);
      
      toast({
        title: "Logout berhasil",
        description: "Anda telah keluar dari sistem",
      });
      
      // Redirect ke login setelah logout berhasil
      setLocation("/login");
    } catch (error) {
      console.error("Logout error:", error);
      toast({
        variant: "destructive",
        title: "Logout gagal",
        description: "Terjadi kesalahan saat logout",
      });
      
      // Jika logout gagal, tetap coba redirect ke login
      setLocation("/login");
    }
  };

  return {
    user: user || null,
    isLoading: isLoading && isQueryLoading,
    isAuthenticated: !!user,
    logout,
    login
  };
}