export type ConnectionState = 'invited' | 'review' | 'confirmed' | 'connected' | 'expired' | 'unavailable';

interface Connection {
  id: string;
  status: ConnectionState;
  expiresAt: string;
}

export interface ProviderConnection extends Connection {
  clinic: string;
  location: string;
}

export interface ChartConnection extends Connection {
  email: string;
}
