import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogIn, User, Key } from 'lucide-react';

const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await login(username.trim(), password);
      setLoading(false);
      if (result.success) {
        const role = result.user?.role;
        if (role === 'admin') navigate('/admin');
        else if (role === 'driver') navigate('/driver');
        else navigate('/');
      } else {
        setError(result.message);
      }
    } catch (e) {
      setLoading(false);
      setError('Login failed');
    }
  };

  const autofill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-teal-600 rounded-xl flex items-center justify-center">
            <LogIn className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">FleetManager Pro</h1>
            <p className="text-xs text-gray-500">Secure Login</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Username</label>
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-gray-400" />
              <input value={username} onChange={(e) => setUsername(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500" placeholder="username" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-gray-400" />
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500" placeholder="password" />
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2 bg-gradient-to-r from-teal-500 to-teal-600 text-white rounded-lg font-medium hover:shadow-md transition-all">
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
            <button type="button" onClick={() => { setUsername(''); setPassword(''); setError(''); }} className="px-4 py-2 bg-white border border-gray-200 rounded-lg">Clear</button>
          </div>
        </form>

        <div className="mt-4 text-xs text-gray-500">
          <p className="mb-2">Demo credentials (for testing):</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => autofill('admin', 'admin123')} className="px-3 py-1 bg-gray-100 rounded text-sm">Admin</button>
            <button onClick={() => autofill('rahim', 'rahim123')} className="px-3 py-1 bg-gray-100 rounded text-sm">Rahim (Driver)</button>
            <button onClick={() => autofill('sarath', 'sarath123')} className="px-3 py-1 bg-gray-100 rounded text-sm">Sarath (Driver)</button>
            <button onClick={() => autofill('ajith', 'ajith123')} className="px-3 py-1 bg-gray-100 rounded text-sm">Ajith (Driver)</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
