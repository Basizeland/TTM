import { useEffect, useState, type FormEvent } from 'react';
import { apiClient, type StaffRole, type StaffUser } from '../api/client';

interface UserManagerProps {
  initialUsers?: StaffUser[];
  createUser?: (username: string, password: string, role: StaffRole) => Promise<StaffUser>;
}

const ROLE_BADGES: Record<StaffRole, string> = {
  viewer: 'bg-abyss-900/8 text-abyss-700',
  technician: 'bg-lagoon-100 text-lagoon-700',
  manager: 'bg-kelp-100 text-kelp-700',
  admin: 'bg-coral-100 text-coral-600',
};

export function UserManager({ initialUsers, createUser = (username, password, role) => apiClient.createStaffUser(username, password, role) }: UserManagerProps) {
  const [users, setUsers] = useState<StaffUser[]>(initialUsers ?? []);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffRole>('technician');
  const [loading, setLoading] = useState(initialUsers === undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialUsers !== undefined) return;
    let cancelled = false;
    apiClient.listUsers()
      .then((result) => { if (!cancelled) setUsers(result); })
      .catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Failed to load users'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [initialUsers]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const created = await createUser(username, password, role);
      setUsers((current) => [...current, created].sort((a, b) => a.username.localeCompare(b.username)));
      setUsername('');
      setPassword('');
      setRole('technician');
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
      <div className="mb-4 animate-rise">
        <h2 className="text-2xl font-bold text-abyss-900 tracking-tight">Staff Accounts</h2>
        <p className="text-abyss-900/50 text-sm">Create local accounts and assign the minimum role each staff member needs.</p>
      </div>

      <div className="card p-4 sm:p-6 mb-4 animate-rise" style={{ animationDelay: '40ms' }}>
        <h3 className="font-display text-lg font-bold mb-4 text-abyss-900">Add staff member</h3>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="new-staff-username" className="label">New username</label>
            <input id="new-staff-username" value={username} onChange={(event) => setUsername(event.target.value)} minLength={1} maxLength={100} required autoComplete="off" className="input" />
          </div>
          <div>
            <label htmlFor="new-staff-role" className="label">Role</label>
            <select id="new-staff-role" value={role} onChange={(event) => setRole(event.target.value as StaffRole)} className="input">
              <option value="viewer">Viewer — read only</option>
              <option value="technician">Technician — operational updates</option>
              <option value="manager">Manager — records and configuration</option>
              <option value="admin">Administrator — staff accounts and all access</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="new-staff-password" className="label">Temporary password</label>
            <input id="new-staff-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} required autoComplete="new-password" className="input" />
            <p className="text-xs text-abyss-900/45 mt-1">At least 12 characters. Share it securely.</p>
          </div>
          {error && <div role="alert" className="md:col-span-2 bg-coral-50 border border-coral-200 text-coral-700 rounded-xl p-3 text-sm">{error}</div>}
          <div className="md:col-span-2">
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Creating…' : 'Create staff account'}
            </button>
          </div>
        </form>
      </div>

      <div className="card overflow-hidden animate-rise" style={{ animationDelay: '80ms' }}>
        <div className="px-4 py-3 bg-abyss-900/3 border-b border-abyss-900/8 font-display font-bold text-abyss-900">Existing staff</div>
        {loading ? (
          <div className="p-6 text-abyss-900/50 text-sm">Loading staff accounts…</div>
        ) : users.length === 0 ? (
          <div className="p-6 text-abyss-900/50 text-sm">No staff accounts found.</div>
        ) : (
          <div className="divide-y divide-abyss-900/6">
            {users.map((staff) => (
              <div key={staff.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-abyss-900">{staff.username}</div>
                  <div className="text-xs text-abyss-900/45">{staff.active === false ? 'Inactive' : 'Active'}</div>
                </div>
                <span className={`badge capitalize ${ROLE_BADGES[staff.role]}`}>{staff.role}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
