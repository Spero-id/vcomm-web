import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const isCapacitor = () => {
  return !!(window as any).Capacitor;
};

export function ServerSetup() {
  const [location] = useLocation();
  const [serverHost, setServerHost] = useState('31.97.50.227'); // Default IP
  const [serverPort, setServerPort] = useState('5000');
  const [isSetup, setIsSetup] = useState(false);

  // Only show on login or register pages
  const showServerSetup = location === '/login' || location === '/register' || location === '/';

  useEffect(() => {
    // Load saved server config
    const savedHost = localStorage.getItem('vcomm_server_host');
    const savedPort = localStorage.getItem('vcomm_server_port');
    
    if (savedHost) {
      setServerHost(savedHost);
      setServerPort(savedPort || '5000');
      setIsSetup(true);
    }
  }, []);

  const handleSave = () => {
    if (!serverHost) {
      alert('Please enter server IP address (e.g., 31.97.50.227)');
      return;
    }

    localStorage.setItem('vcomm_server_host', serverHost);
    localStorage.setItem('vcomm_server_port', serverPort);
    setIsSetup(true);
    
    // Reload to apply new connection
    window.location.reload();
  };

  const handleReset = () => {
    localStorage.removeItem('vcomm_server_host');
    localStorage.removeItem('vcomm_server_port');
    setServerHost('31.97.50.227'); // Reset to default IP
    setServerPort('5000');
    setIsSetup(false);
  };

  // Only show on Capacitor (Android) AND on login/register pages
  if (!isCapacitor() || !showServerSetup) {
    return null;
  }

  if (isSetup) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <Card className="w-64">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Server Connection</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xs space-y-1">
              <p><strong>Host:</strong> {serverHost}</p>
              <p><strong>Port:</strong> {serverPort}</p>
              <Button 
                size="sm" 
                variant="outline" 
                className="w-full mt-2"
                onClick={handleReset}
              >
                Change Server
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-background z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Server Setup</CardTitle>
          <CardDescription>
            Enter your VComm server IP address to connect
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-2 block">Server IP Address</label>
            <Input
              type="text"
              placeholder="192.168.1.100"
              value={serverHost}
              onChange={(e) => setServerHost(e.target.value)}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Example: 192.168.1.100 or 10.0.0.5
            </p>
          </div>
          
          <div>
            <label className="text-sm font-medium mb-2 block">Port</label>
            <Input
              type="text"
              placeholder="5000"
              value={serverPort}
              onChange={(e) => setServerPort(e.target.value)}
            />
          </div>

          <Button onClick={handleSave} className="w-full">
            Connect to Server
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
