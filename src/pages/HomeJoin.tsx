import React, { useState } from 'react';
import { ExternalLink, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function HomeJoin() {
  const { signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthError(null);
    const err = await signInWithEmail(email, password);
    if (err) setAuthError(err);
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-[#FFF1F2] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <img
            src="/logo_new.jpg"
            alt="Magrana Logo"
            className="w-16 h-16 rounded-2xl object-contain mx-auto shadow-lg border border-slate-200 dark:border-slate-700"
          />
          <div>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Magrana <span className="text-amber-600 dark:text-amber-400">Edukard</span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Cartas coleccionables de temario, repaso activo y gamificación para el aula.
            </p>
          </div>
        </div>

        {/* Acceso docente */}
        <form onSubmit={handleTeacherLogin} className="magrana-card rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            <Lock className="w-3.5 h-3.5" />
            <span>Acceso Docente · Cuenta Magrana</span>
          </div>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Correo de tu cuenta Magrana"
            className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-sm"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña"
            className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-sm"
          />
          {authError && <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">{authError}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-extrabold cursor-pointer shadow-sm"
          >
            {submitting ? 'Entrando...' : 'Entrar al Panel Docente'}
          </button>
        </form>

        {/* Información para alumnado */}
        <div className="magrana-card rounded-2xl p-5 text-center space-y-2.5">
          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
            ¿Eres alumno/a?
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Entra a tu clase en el portal de <strong>Magrana EDU</strong> y abre la pestaña{' '}
            <strong>Mis Cartas y Sobres</strong> para ver tu álbum y monedas sin necesidad de códigos.
          </p>
          <a
            href="https://magranaedu.com/dashboard/classes"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-extrabold transition"
          >
            <span>Ir a Mis Clases en Magrana</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
