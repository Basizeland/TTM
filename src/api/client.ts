import type { AppState } from '../types';
import type { Action } from '../context/AppContext';

export type ServerAction = Exclude<Action, { type: 'SET_STATE' }>;

export interface DataSnapshot {
  state: AppState;
  revision: number;
}

export interface AuthUser {
  id: string;
  username: string;
  role: 'viewer' | 'technician' | 'manager' | 'admin';
}

export interface StaffUser extends AuthUser {
  active?: boolean;
  createdAt?: string;
}

export type StaffRole = AuthUser['role'];

export interface ActivityEntry {
  id: number;
  action: string;
  entityType: string | null;
  entityId: string | null;
  details: unknown;
  createdAt: string;
  actorUsername: string | null;
}

export class RevisionConflictError extends Error {
  revision: number;
  state: AppState;

  constructor(snapshot: DataSnapshot) {
    super('Data changed on another device. Your action was not applied.');
    this.name = 'RevisionConflictError';
    this.revision = snapshot.revision;
    this.state = snapshot.state;
  }
}

export class AuthenticationError extends Error {}

export class ApiClient {
  private fetcher: typeof fetch;
  private baseUrl: string;

  constructor(fetcher: typeof fetch = fetch, baseUrl = import.meta.env.VITE_API_URL || '/api') {
    this.fetcher = fetcher;
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const fetcher = this.fetcher;
    const response = await fetcher(`${this.baseUrl}${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
    const body = await response.json().catch(() => ({}));
    if (response.status === 401) throw new AuthenticationError('Authentication required');
    if (!response.ok) {
      const error = new Error(body.error || `Request failed (${response.status})`);
      Object.assign(error, { status: response.status, body });
      throw error;
    }
    return body as T;
  }

  async login(username: string, password: string): Promise<AuthUser> {
    const result = await this.request<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    return result.user;
  }

  async me(): Promise<AuthUser> {
    const result = await this.request<{ user: AuthUser }>('/auth/me');
    return result.user;
  }

  async logout(): Promise<void> {
    await this.request('/auth/logout', { method: 'POST' });
  }

  loadData(): Promise<DataSnapshot> {
    return this.request<DataSnapshot>('/data');
  }

  photoUrl(photoId: string): string {
    return `${this.baseUrl}/photos/${photoId}`;
  }

  async uploadPhoto(blob: Blob, contentType: string): Promise<string> {
    const result = await this.request<{ photoId: string }>('/photos', {
      method: 'POST',
      body: blob,
      headers: { 'Content-Type': contentType },
    });
    return result.photoId;
  }

  async deletePhoto(photoId: string): Promise<void> {
    await this.request(`/photos/${photoId}`, { method: 'DELETE' });
  }

  async listActivity(limit = 200): Promise<ActivityEntry[]> {
    const result = await this.request<{ entries: ActivityEntry[] }>(`/activity?limit=${limit}`);
    return result.entries;
  }

  async listUsers(): Promise<StaffUser[]> {
    const result = await this.request<{ users: StaffUser[] }>('/users');
    return result.users;
  }

  async createStaffUser(username: string, password: string, role: StaffRole): Promise<StaffUser> {
    const result = await this.request<{ user: StaffUser }>('/users', {
      method: 'POST',
      body: JSON.stringify({ username, password, role }),
    });
    return result.user;
  }

  async command(action: ServerAction, expectedRevision: number): Promise<DataSnapshot> {
    try {
      return await this.request<DataSnapshot>('/commands', {
        method: 'POST',
        body: JSON.stringify({ expectedRevision, action }),
      });
    } catch (error) {
      const candidate = error as Error & { status?: number; body?: DataSnapshot };
      if (candidate.status === 409 && candidate.body) {
        throw new RevisionConflictError(candidate.body);
      }
      throw error;
    }
  }
}

export const apiClient = new ApiClient();
