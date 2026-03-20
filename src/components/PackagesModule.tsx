import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, where, onSnapshot, updateDoc, doc, addDoc, Timestamp } from 'firebase/firestore';
import { WhatsAppPackage, UserProfile, Sede, Transaction, Branch } from '../types';
import { Card, Button, Input, Badge, cn } from './ui';
import { 
  Package, 
  Receipt, 
  Calendar, 
  DollarSign, 
  Search, 
  Filter,
  CheckCircle2,
  Clock,
  ArrowRight,
  Printer,
  BarChart3,
  Download
} from 'lucide-react';
import { format, startOfDay, endOfDay, isWithinInterval, parseISO } from 'date-fns';

export default function PackagesModule({ profile }: { profile: UserProfile }) {
  const [packages, setPackages] = useState<WhatsAppPackage[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedSede, setSelectedSede] = useState<string>(profile.role === 'Admin General' ? 'Todas' : profile.sede);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<WhatsAppPackage['estado'] | 'Todos'>('Todos');
  const [dateRange, setDateRange] = useState({
    start: format(new Date(), 'yyyy-MM-dd'),
    end: format(new Date(), 'yyyy-MM-dd')
  });
  const [showCuadre, setShowCuadre] = useState(false);

  useEffect(() => {
    // Fetch branches first
    const bQuery = query(collection(db, 'branches'));
    const unsubscribeBranches = onSnapshot(bQuery, (snapshot) => {
      setBranches(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Branch)));
    });

    // Fetch packages based on role and sede
    let q = query(collection(db, 'packages'));
    if (profile.role !== 'Admin General' || selectedSede !== 'Todas') {
      q = query(collection(db, 'packages'), where('sede', '==', selectedSede));
    }
    
    const unsubscribePackages = onSnapshot(q, (snapshot) => {
      const pkgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WhatsAppPackage));
      setPackages(pkgs.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
      setLoading(false);
    });

    return () => {
      unsubscribeBranches();
      unsubscribePackages();
    };
  }, [selectedSede, profile.role]);

  const handleFacturar = async (pkg: WhatsAppPackage) => {
    if (pkg.estado === 'Pagado') return;
    
    try {
      // 1. Update package status
      await updateDoc(doc(db, 'packages', pkg.id), {
        estado: 'Pagado',
        updatedAt: new Date().toISOString()
      });

      // 2. Create transaction
      await addDoc(collection(db, 'transactions'), {
        tipo: 'Ingreso',
        monto: pkg.costo,
        categoria: 'Facturación Paquete',
        descripcion: `Pago paquete ${pkg.cod} - ${pkg.cliente}`,
        fecha: new Date().toISOString().split('T')[0],
        sede: pkg.sede,
        createdAt: new Date().toISOString()
      });

      alert(`Paquete ${pkg.cod} facturado con éxito.`);
    } catch (error) {
      console.error('Error al facturar:', error);
      alert('Error al procesar la facturación.');
    }
  };

  const filteredPackages = packages.filter(p => {
    const matchesSearch = p.cliente.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.cod.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.tienda.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'Todos' || p.estado === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const cuadrePackages = packages.filter(p => {
    if (p.estado !== 'Pagado') return false;
    const date = parseISO(p.updatedAt);
    return isWithinInterval(date, {
      start: startOfDay(parseISO(dateRange.start)),
      end: endOfDay(parseISO(dateRange.end))
    });
  });

  const totalCuadre = cuadrePackages.reduce((sum, p) => sum + p.costo, 0);

  return (
    <div className="p-8 space-y-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div>
            <h1 className="text-3xl font-bold text-zinc-900">Facturación de Paquetes</h1>
            <p className="text-zinc-500">Sucursal: {selectedSede}</p>
          </div>
          {profile.role === 'Admin General' && (
            <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-zinc-200 shadow-sm">
              <Package size={16} className="ml-2 text-zinc-400" />
              <select 
                value={selectedSede}
                onChange={(e) => setSelectedSede(e.target.value)}
                className="bg-transparent border-none text-sm font-bold focus:ring-0 cursor-pointer pr-8"
              >
                <option value="Todas">Todas las Sucursales</option>
                {branches.map(b => (
                  <option key={b.id} value={b.nombre}>{b.nombre}</option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className="flex gap-4">
          <Button 
            variant={showCuadre ? "primary" : "outline"} 
            onClick={() => setShowCuadre(!showCuadre)}
            className="h-full px-6"
          >
            <BarChart3 size={20} />
            {showCuadre ? 'Ver Listado' : 'Generar Cuadre'}
          </Button>
        </div>
      </header>

      {showCuadre ? (
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex flex-col md:flex-row items-end gap-4 mb-8">
              <div className="flex-1">
                <Input 
                  label="Desde" 
                  type="date" 
                  value={dateRange.start} 
                  onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                />
              </div>
              <div className="flex-1">
                <Input 
                  label="Hasta" 
                  type="date" 
                  value={dateRange.end} 
                  onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                />
              </div>
              <div className="bg-emerald-50 px-8 py-3 rounded-2xl border border-emerald-100 text-right min-w-[200px]">
                <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Total Cuadre</p>
                <p className="text-2xl font-black text-emerald-700">RD${totalCuadre.toLocaleString()}</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                    <th className="px-6 py-4">Fecha Pago</th>
                    <th className="px-6 py-4">COD / Cliente</th>
                    <th className="px-6 py-4">Tienda / Art</th>
                    <th className="px-6 py-4 text-right">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {cuadrePackages.map(pkg => (
                    <tr key={pkg.id} className="hover:bg-zinc-50 transition-all">
                      <td className="px-6 py-4 text-xs text-zinc-500">
                        {format(parseISO(pkg.updatedAt), 'dd/MM/yyyy HH:mm')}
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-bold text-zinc-900">{pkg.cliente}</p>
                        <div className="flex items-center gap-2">
                          <p className="text-xs text-zinc-500">COD: {pkg.cod}</p>
                          <span className="text-[10px] bg-zinc-100 px-1.5 rounded text-zinc-500 font-medium">{pkg.zona}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-zinc-700">{pkg.tienda}</p>
                        <p className="text-xs text-zinc-400">{pkg.articulo}</p>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <p className="font-black text-zinc-900">RD${pkg.costo.toLocaleString()}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {cuadrePackages.length === 0 && (
                <div className="p-12 text-center text-zinc-400">
                  <Receipt size={48} className="mx-auto mb-4 opacity-20" />
                  <p>No hay paquetes facturados en este rango.</p>
                </div>
              )}
            </div>
            
            <div className="mt-8 flex justify-end">
              <Button variant="outline" onClick={() => window.print()} className="print:hidden">
                <Printer size={18} />
                Imprimir Cuadre
              </Button>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          <Card className="flex flex-col">
            <div className="p-6 border-b border-zinc-100 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
                <input 
                  type="text"
                  placeholder="Buscar por cliente, COD o tienda..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-zinc-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
                />
              </div>
              <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
                {(['Todos', 'Abierto', 'Entregado', 'Pagado'] as const).map(status => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={cn(
                      "px-4 py-2 rounded-lg text-xs font-bold transition-all border whitespace-nowrap",
                      statusFilter === status 
                        ? "bg-emerald-600 text-white border-emerald-600" 
                        : "bg-white text-zinc-500 border-zinc-200 hover:bg-zinc-50"
                    )}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Cliente / COD</th>
                    <th className="px-6 py-4">Tienda / Art</th>
                    <th className="px-6 py-4">Costo</th>
                    <th className="px-6 py-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredPackages.map(pkg => (
                    <tr key={pkg.id} className="hover:bg-zinc-50 transition-all">
                      <td className="px-6 py-4">
                        <Badge variant={
                          pkg.estado === 'Abierto' ? 'warning' :
                          pkg.estado === 'Entregado' ? 'success' :
                          'default'
                        }>
                          {pkg.estado}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-bold text-zinc-900">{pkg.cliente}</p>
                        <div className="flex items-center gap-2">
                          <p className="text-xs text-zinc-500">COD: {pkg.cod}</p>
                          <span className="text-[10px] bg-zinc-100 px-1.5 rounded text-zinc-500 font-medium">{pkg.zona}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-zinc-700">{pkg.tienda}</p>
                        <p className="text-xs text-zinc-400">{pkg.articulo}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-black text-zinc-900">RD${pkg.costo.toLocaleString()}</p>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {pkg.estado !== 'Pagado' ? (
                          <Button 
                            onClick={() => handleFacturar(pkg)}
                            className="bg-emerald-600 hover:bg-emerald-700"
                          >
                            <Receipt size={16} />
                            Facturar
                          </Button>
                        ) : (
                          <div className="flex items-center justify-end gap-1 text-emerald-600 font-bold text-xs">
                            <CheckCircle2 size={16} />
                            Facturado
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredPackages.length === 0 && (
                <div className="p-12 text-center text-zinc-400">
                  <Package size={48} className="mx-auto mb-4 opacity-20" />
                  <p>No se encontraron paquetes.</p>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
