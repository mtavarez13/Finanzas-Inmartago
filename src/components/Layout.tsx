import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { doc, getDoc, onSnapshot, updateDoc, query, collection, where, getDocs, setDoc, deleteDoc } from 'firebase/firestore';
import { UserProfile, Sede } from '../types';
import Auth from './Auth';
import { 
  LayoutDashboard, 
  MessageSquare, 
  Receipt, 
  Package, 
  Calculator, 
  LogOut, 
  User as UserIcon,
  Menu,
  X,
  ChevronRight,
  Building2,
  Users,
  BarChart3
} from 'lucide-react';
import { Button, cn } from './ui';
import WhatsAppModule from './WhatsAppModule';
import AccountingModule from './AccountingModule';
import InventoryModule from './InventoryModule';
import CashClosureModule from './CashClosureModule';
import BranchManagement from './BranchManagement';
import UserManagement from './UserManagement';
import PackagesModule from './PackagesModule';

export default function Layout() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'whatsapp' | 'accounting' | 'inventory' | 'cash' | 'branches' | 'users' | 'packages'>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  enum OperationType {
    CREATE = 'create',
    UPDATE = 'update',
    DELETE = 'delete',
    LIST = 'list',
    GET = 'get',
    WRITE = 'write',
  }

  interface FirestoreErrorInfo {
    error: string;
    operationType: OperationType;
    path: string | null;
    authInfo: {
      userId: string | undefined;
      email: string | null | undefined;
      emailVerified: boolean | undefined;
      isAnonymous: boolean | undefined;
      tenantId: string | null | undefined;
      providerInfo: {
        providerId: string;
        displayName: string | null;
        email: string | null;
        photoUrl: string | null;
      }[];
    }
  }

  function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
    const errInfo: FirestoreErrorInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        isAnonymous: auth.currentUser?.isAnonymous,
        tenantId: auth.currentUser?.tenantId,
        providerInfo: auth.currentUser?.providerData.map(provider => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL
        })) || []
      },
      operationType,
      path
    }
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  }

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (u) {
        console.log('Auth state changed: User logged in', u.email, u.uid);
        
        // Always listen to the UID document
        const setupProfileListener = () => {
          if (unsubscribeProfile) unsubscribeProfile();
          unsubscribeProfile = onSnapshot(doc(db, 'users', u.uid), async (docSnap) => {
            setError(null);
            if (docSnap.exists()) {
              const data = docSnap.data() as UserProfile;
              console.log(`Profile updated (Real-time from ${u.uid}):`, data);
              
              // Auto-promote primary admin if needed
              if (u.email === 'martin.tavarez.gomez@gmail.com' && data.role !== 'Admin General') {
                await updateDoc(doc(db, 'users', u.uid), { role: 'Admin General' });
              } else {
                setProfile(data);
                setLoading(false);
              }
            } else {
              console.log(`Profile document ${u.uid} does not exist yet`);
              // Profile doesn't exist at UID, try to find and migrate
              await handleProfileSync(u);
            }
          }, (error) => {
            console.error('Profile listener error:', error);
            setError('Error al cargar el perfil. Por favor, intenta de nuevo.');
            setLoading(false);
          });
        };

        const handleProfileSync = async (user: User) => {
          try {
            // 1. Check if profile exists by email (pre-created)
            const qEmail = query(collection(db, 'users'), where('email', '==', user.email));
            const emailSnapshot = await getDocs(qEmail);
            
            if (!emailSnapshot.empty) {
              const existingDoc = emailSnapshot.docs[0];
              const existingData = existingDoc.data();
              console.log('Profile found by email, migrating to UID ID:', existingDoc.id, '->', user.uid);
              
              // Create new doc with UID as ID
              await setDoc(doc(db, 'users', user.uid), {
                ...existingData,
                uid: user.uid,
                updatedAt: new Date().toISOString()
              });
              
              // Delete old doc if ID was different
              if (existingDoc.id !== user.uid) {
                await deleteDoc(doc(db, 'users', existingDoc.id));
              }
              return;
            }

            // 2. Check if profile exists by UID field but different ID
            const qUid = query(collection(db, 'users'), where('uid', '==', user.uid));
            const uidSnapshot = await getDocs(qUid);
            if (!uidSnapshot.empty && uidSnapshot.docs[0].id !== user.uid) {
               const existingDoc = uidSnapshot.docs[0];
               const existingData = existingDoc.data();
               console.log('Profile found by UID field, migrating to UID ID:', existingDoc.id, '->', user.uid);
               await setDoc(doc(db, 'users', user.uid), {
                 ...existingData,
                 updatedAt: new Date().toISOString()
               });
               await deleteDoc(doc(db, 'users', existingDoc.id));
               return;
            }

            // 3. Create default profiles if absolutely nothing found
            if (user.email === 'martin.tavarez.gomez@gmail.com') {
              console.log('Creating primary admin profile...');
              await setDoc(doc(db, 'users', user.uid), {
                uid: user.uid,
                email: user.email,
                role: 'Admin General',
                sede: 'Dajabón',
                enabledModules: ['whatsapp', 'accounting', 'inventory', 'cash', 'branches', 'packages'],
                createdAt: new Date().toISOString()
              });
            } else {
              console.log('Creating default operator profile...');
              await setDoc(doc(db, 'users', user.uid), {
                uid: user.uid,
                email: user.email,
                role: 'Operador',
                sede: 'Sin Asignar',
                enabledModules: [],
                createdAt: new Date().toISOString()
              });
            }
          } catch (error) {
            console.error('Error syncing profile:', error);
            // Don't throw here to avoid crashing the auth listener, but log it
          }
        };

        setupProfileListener();
      } else {
        console.log('Auth state changed: User logged out');
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const isGeneralAdmin = profile?.role === 'Admin General';
  const isAdmin = isGeneralAdmin || profile?.role === 'Admin';

  const navItems = React.useMemo(() => [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ...(isAdmin || profile?.enabledModules?.includes('whatsapp') ? [{ id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare }] : []),
    ...(isAdmin || profile?.enabledModules?.includes('packages') ? [{ id: 'packages', label: 'Paquetes', icon: Receipt }] : []),
    ...(isAdmin || profile?.enabledModules?.includes('accounting') ? [{ id: 'accounting', label: 'Contabilidad', icon: Calculator }] : []),
    ...(isAdmin || profile?.enabledModules?.includes('inventory') ? [{ id: 'inventory', label: 'Inventario', icon: Package }] : []),
    ...(isAdmin || profile?.enabledModules?.includes('cash') ? [{ id: 'cash', label: 'Cierre de Caja', icon: BarChart3 }] : []),
    ...(isAdmin ? [
      { id: 'branches', label: 'Sucursales', icon: Building2 },
      { id: 'users', label: 'Usuarios', icon: Users }
    ] : []),
  ], [isAdmin, isGeneralAdmin, profile?.enabledModules]);

  // Redirect to dashboard if activeTab is not in navItems
  useEffect(() => {
    if (profile && !loading) {
      const isTabAllowed = navItems.some(item => item.id === activeTab);
      if (!isTabAllowed) {
        console.log(`Active tab ${activeTab} not allowed, redirecting to dashboard`);
        setActiveTab('dashboard');
      }
    }
  }, [profile, loading, activeTab, navItems]);

  if (loading || (user && !profile && !error)) return <div className="min-h-screen bg-zinc-50 flex items-center justify-center">Cargando perfil...</div>;
  if (!user) return <Auth />;

  if (error) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-2xl border border-zinc-200 shadow-sm max-w-md text-center">
          <h2 className="text-xl font-bold text-zinc-900 mb-4">Error de Conexión</h2>
          <p className="text-zinc-500 mb-6">{error}</p>
          <Button onClick={() => window.location.reload()} className="w-full">
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  const handleLogout = () => signOut(auth);

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <div className="p-8 space-y-8">
            <header className="flex flex-col gap-2">
              <h1 className="text-3xl font-bold text-zinc-900">Bienvenido, {user.displayName}</h1>
              <p className="text-zinc-500">Gestiona tu sucursal de {profile?.sede} con IA.</p>
            </header>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {navItems.slice(1).map(item => (
                <button 
                  key={item.id}
                  onClick={() => setActiveTab(item.id as any)}
                  className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm hover:shadow-md transition-all text-left flex flex-col gap-4 group"
                >
                  <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                    <item.icon size={24} />
                  </div>
                  <div>
                    <h3 className="font-bold text-zinc-900">{item.label}</h3>
                    <p className="text-xs text-zinc-500 mt-1">Acceder al módulo</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      case 'whatsapp': return <WhatsAppModule profile={profile!} />;
      case 'packages': return <PackagesModule profile={profile!} />;
      case 'accounting': return <AccountingModule profile={profile!} />;
      case 'inventory': return <InventoryModule profile={profile!} />;
      case 'cash': return <CashClosureModule profile={profile!} />;
      case 'branches': return <BranchManagement profile={profile!} />;
      case 'users': return <UserManagement profile={profile!} />;
      default: return <div>Módulo en desarrollo</div>;
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex">
      {/* Sidebar */}
      <aside className={cn(
        "bg-white border-r border-zinc-200 transition-all duration-300 flex flex-col",
        sidebarOpen ? "w-64" : "w-20"
      )}>
        <div className="p-6 flex items-center justify-between">
          {sidebarOpen && <span className="font-black text-xl tracking-tighter text-emerald-600 uppercase">Inmartago Finanzas</span>}
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 hover:bg-zinc-100 rounded-lg text-zinc-500">
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={cn(
                "w-full flex items-center gap-3 p-3 rounded-xl transition-all",
                activeTab === item.id 
                  ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20" 
                  : "text-zinc-500 hover:bg-zinc-100"
              )}
            >
              <item.icon size={20} />
              {sidebarOpen && <span className="font-medium">{item.label}</span>}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-zinc-100">
          <div className={cn("flex items-center gap-3 p-3 rounded-xl bg-zinc-50 border border-zinc-100", !sidebarOpen && "justify-center")}>
            <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center text-emerald-600">
              <UserIcon size={16} />
            </div>
            {sidebarOpen && (
              <div className="flex-1 overflow-hidden">
                <p className="text-xs font-bold text-zinc-900 truncate">{user.displayName}</p>
                <p className="text-[10px] text-zinc-500 truncate">{profile?.role} - {profile?.sede}</p>
              </div>
            )}
          </div>
          <button 
            onClick={handleLogout}
            className={cn(
              "w-full flex items-center gap-3 p-3 mt-2 rounded-xl text-red-500 hover:bg-red-50 transition-all",
              !sidebarOpen && "justify-center"
            )}
          >
            <LogOut size={20} />
            {sidebarOpen && <span className="font-medium">Cerrar Sesión</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {renderContent()}
      </main>
    </div>
  );
}
