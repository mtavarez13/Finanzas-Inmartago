import { useState } from 'react';
import { signInWithPopup, GoogleAuthProvider, signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { Button, Card, Input } from './ui';
import { LogIn, ShieldCheck, Mail, Lock } from 'lucide-react';

export default function Auth() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showEmailLogin, setShowEmailLogin] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      // handleUserSync is now handled in Layout.tsx
    } catch (error) {
      console.error("Login error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      // handleUserSync is now handled in Layout.tsx
    } catch (error: any) {
      console.error("Login error:", error);
      alert('Error al iniciar sesión: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const [error, setError] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
      <Card className="max-w-md w-full p-8 text-center flex flex-col items-center gap-6">
        <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center text-emerald-600">
          <ShieldCheck size={32} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">LogiFin Sede</h1>
          <p className="text-zinc-500 mt-2">Sistema integral de gestión financiera y logística</p>
        </div>

        {showEmailLogin ? (
          <form onSubmit={handleEmailLogin} className="w-full space-y-4">
            <Input 
              label="Correo Electrónico"
              value={email}
              onChange={e => setEmail(e.target.value)}
              type="email"
              placeholder="usuario@ejemplo.com"
            />
            <Input 
              label="Contraseña"
              value={password}
              onChange={e => setPassword(e.target.value)}
              type="password"
              placeholder="••••••••"
            />
            <Button 
              type="submit"
              disabled={loading}
              className="w-full py-3"
            >
              {loading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
            </Button>
            <button 
              type="button"
              onClick={() => setShowEmailLogin(false)}
              className="text-sm text-emerald-600 font-medium hover:underline"
            >
              Volver a Google Login
            </button>
          </form>
        ) : (
          <div className="w-full space-y-3">
            <Button 
              onClick={handleGoogleLogin} 
              disabled={loading}
              className="w-full py-3"
            >
              <LogIn size={20} />
              {loading ? 'Iniciando sesión...' : 'Continuar con Google'}
            </Button>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-200"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-zinc-400">O accede con</span>
              </div>
            </div>
            <Button 
              variant="secondary"
              onClick={() => setShowEmailLogin(true)}
              className="w-full py-3"
            >
              <Mail size={20} />
              Correo y Contraseña
            </Button>
          </div>
        )}

        <p className="text-xs text-zinc-400">
          Acceso restringido a personal autorizado.
        </p>
      </Card>
    </div>
  );
}
