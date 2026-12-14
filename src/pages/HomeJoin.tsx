import React, { useState } from 'react';
import { ExternalLink, Lock } from 'lucide-react';
import { LanguageSelector, useMagranaI18n, type MagranaLocale } from '@magrana/ui';
import { useAuth } from '../context/AuthContext';

interface EdukardJoinCopy {
  subtitle: string;
  teacherHeader: string;
  emailPlaceholder: string;
  passwordPlaceholder: string;
  enteringBtn: string;
  enterPanelBtn: string;
  studentQuestion: string;
  studentDescPrefix: string;
  studentDescTab: string;
  studentDescSuffix: string;
  goToClassesBtn: string;
}

const EDUKARD_JOIN_COPY: Record<MagranaLocale, EdukardJoinCopy> = {
  es: {
    subtitle: 'Cartas coleccionables de temario, repaso activo y gamificación para el aula.',
    teacherHeader: 'Acceso Docente · Cuenta Magrana',
    emailPlaceholder: 'Correo de tu cuenta Magrana',
    passwordPlaceholder: 'Contraseña',
    enteringBtn: 'Entrando...',
    enterPanelBtn: 'Entrar al Panel Docente',
    studentQuestion: '¿Eres alumno/a?',
    studentDescPrefix: 'Entra a tu clase en el portal de Magrana EDU y abre la pestaña',
    studentDescTab: 'Mis Cartas y Sobres',
    studentDescSuffix: 'para ver tu álbum y monedas sin necesidad de códigos.',
    goToClassesBtn: 'Ir a Mis Clases en Magrana',
  },
  ca: {
    subtitle: "Cartes col·leccionables de temari, repàs actiu i gamificació per a l'aula.",
    teacherHeader: 'Accés Docent · Compte Magrana',
    emailPlaceholder: 'Correu del teu compte Magrana',
    passwordPlaceholder: 'Contrasenya',
    enteringBtn: 'Entrant...',
    enterPanelBtn: 'Entrar al Tauler Docent',
    studentQuestion: 'Ets alumne/a?',
    studentDescPrefix: 'Entra a la teva classe al portal de Magrana EDU i obre la pestanya',
    studentDescTab: 'Les meves Cartes i Sobres',
    studentDescSuffix: 'per veure el teu àlbum i monedes sense necessitat de codis.',
    goToClassesBtn: 'Anar a Les meves Classes a Magrana',
  },
  va: {
    subtitle: "Cartes col·leccionables de temari, repàs actiu i gamificació per a l'aula.",
    teacherHeader: 'Accés Docent · Compte Magrana',
    emailPlaceholder: 'Correu del teu compte Magrana',
    passwordPlaceholder: 'Contrasenya',
    enteringBtn: 'Entrant...',
    enterPanelBtn: 'Entrar al Tauler Docent',
    studentQuestion: 'Eres alumne/a?',
    studentDescPrefix: 'Entra en la teua classe al portal de Magrana EDU i obri la pestanya',
    studentDescTab: 'Les meues Cartes i Sobres',
    studentDescSuffix: 'per a vore el teu àlbum i monedes sense necessitat de codis.',
    goToClassesBtn: 'Anar a Les meues Classes en Magrana',
  },
  gl: {
    subtitle: 'Cartas coleccionables de temario, repaso activo e gamificación para a aula.',
    teacherHeader: 'Acceso Docente · Conta Magrana',
    emailPlaceholder: 'Correo da túa conta Magrana',
    passwordPlaceholder: 'Contrasinal',
    enteringBtn: 'Entrando...',
    enterPanelBtn: 'Entrar ao Panel Docente',
    studentQuestion: 'Es alumno/a?',
    studentDescPrefix: 'Entra na túa clase no portal de Magrana EDU e abre a pestana',
    studentDescTab: 'As miñas Cartas e Sobres',
    studentDescSuffix: 'para ver o teu álbum e moedas sen necesidade de códigos.',
    goToClassesBtn: 'Ir ás Miñas Clases en Magrana',
  },
  eu: {
    subtitle: 'Gai-zerrendako karta bildumagarriak, errepaso aktiboa eta gamifikazioa gelarako.',
    teacherHeader: 'Irakasleen Sarbidea · Magrana Kontua',
    emailPlaceholder: 'Zure Magrana kontuko posta',
    passwordPlaceholder: 'Pasahitza',
    enteringBtn: 'Sartzen...',
    enterPanelBtn: 'Sartu Irakasle Panelera',
    studentQuestion: 'Ikaslea zara?',
    studentDescPrefix: 'Sartu zure gelan Magrana EDU atarian eta ireki fitxa hau:',
    studentDescTab: 'Nire Kartak eta Gutun-azalak',
    studentDescSuffix: 'zure albuma eta txanponak koderik gabe ikusteko.',
    goToClassesBtn: 'Joan Nire Geletara Magranan',
  },
};

export default function HomeJoin() {
  const { signInWithEmail } = useAuth();
  const { locale } = useMagranaI18n();
  const copy = EDUKARD_JOIN_COPY[locale] || EDUKARD_JOIN_COPY.es;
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
    <div className="min-h-screen bg-[#FFF1F2] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-4 relative">
      <div className="fixed top-4 right-4 z-30">
        <LanguageSelector compact />
      </div>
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
              {copy.subtitle}
            </p>
          </div>
        </div>

        {/* Acceso docente */}
        <form onSubmit={handleTeacherLogin} className="magrana-card rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            <Lock className="w-3.5 h-3.5" />
            <span>{copy.teacherHeader}</span>
          </div>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={copy.emailPlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-sm"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={copy.passwordPlaceholder}
            className="w-full px-3.5 py-2.5 rounded-xl magrana-input text-sm"
          />
          {authError && <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">{authError}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-extrabold cursor-pointer shadow-sm"
          >
            {submitting ? copy.enteringBtn : copy.enterPanelBtn}
          </button>
        </form>

        {/* Información para alumnado */}
        <div className="magrana-card rounded-2xl p-5 text-center space-y-2.5">
          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
            {copy.studentQuestion}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {copy.studentDescPrefix}{' '}
            <strong>{copy.studentDescTab}</strong> {copy.studentDescSuffix}
          </p>
          <a
            href="https://magranaedu.com/dashboard/classes"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-extrabold transition"
          >
            <span>{copy.goToClassesBtn}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
