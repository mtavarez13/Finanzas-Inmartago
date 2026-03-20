export type Sede = string;

export interface Branch {
  id: string;
  nombre: string;
  direccion: string;
  repartidorNombre: string;
  repartidorTelefono: string;
  zonas: string[]; // List of zones assigned to this branch
}

export interface SedeConfig {
  id: string;
  direccion: string;
  repartidorNombre: string;
  repartidorTelefono: string;
}

export interface WhatsAppPackage {
  id: string;
  cod: string;
  tienda: string;
  zona: string;
  nota: string;
  cliente: string;
  telefono: string;
  sede: Sede;
  estado: 'Abierto' | 'Entregado' | 'Pagado';
  createdAt: string;
  updatedAt: string;
  costo: number;
  articulo: string;
  proveedor?: string;
}

export interface Provider {
  id: string;
  nombre: string;
  telefono?: string;
  email?: string;
  sede: Sede;
}

export interface Transaction {
  id: string;
  tipo: 'Ingreso' | 'Gasto';
  monto: number;
  categoria: string;
  descripcion: string;
  fecha: string;
  sede: Sede;
  facturaUrl?: string;
  facturaData?: {
    monto: number;
    proveedor: string;
    fecha: string;
    numeroFactura: string;
  };
  estado?: 'Pendiente' | 'Pagado';
}

export interface BlumboxPackage {
  id: string;
  tracking: string;
  cliente: string;
  status: 'Disponible';
  sede: Sede;
  checked: boolean;
  valor?: number;
}

export type Module = 'whatsapp' | 'accounting' | 'inventory' | 'cash' | 'branches' | 'packages';

export interface UserProfile {
  uid: string;
  email: string;
  role: 'Admin General' | 'Admin' | 'Operador';
  sede?: Sede;
  enabledModules?: Module[];
}
