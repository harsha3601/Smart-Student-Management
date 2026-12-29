import { useEffect, useState } from 'react';
import type { PublicUser, UniversityConfig } from '../server/erpTypes';
import { erpFetch, setErpToken } from './erp/api';
import { AuthScreen } from './erp/AuthScreen';
import { ErpApp } from './erp/ErpApp';

const FALLBACK_CONFIG: UniversityConfig = {
  name: 'Meridian University',
  shortName: 'UniSphere ERP',
  tagline: 'Unified Digital Campus Platform',
  campusAddress: 'Knowledge Park Road, Bengaluru – 560 064',
  emailDomain: 'meridian.edu.in',
  academicYear: '2026–27 (Odd Semester)',
  minAttendancePct: 75,
  helplinePhone: '+91 80 4120 8800',
  helplineEmail: 'helpdesk@meridian.edu.in',
};

export default function App() {
  const [config, setConfig] = useState<UniversityConfig>(FALLBACK_CONFIG);
  const [departments, setDepartments] = useState<Array<{ id: string; code: string; name: string }>>([
    { id: 'dept-cs', code: 'CSE', name: 'Computer Science & Engineering' },
  ]);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('unisphere_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem('unisphere_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  useEffect(() => {
    erpFetch<{ config: UniversityConfig; departments: Array<{ id: string; code: string; name: string }> }>('/config')
      .then((res) => {
        setConfig(res.config);
        if (Array.isArray(res.departments) && res.departments.length > 0) {
          setDepartments(res.departments);
        }
      })
      .catch(() => {
        // Fallback config stays active if backend is still starting up
      });
  }, []);

  const handleLogout = () => {
    setErpToken(null);
    setUser(null);
  };

  if (!user) {
    return (
      <AuthScreen
        config={config}
        departments={departments}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        onAuthenticated={(u) => setUser(u)}
      />
    );
  }

  return (
    <ErpApp
      user={user}
      config={config}
      darkMode={darkMode}
      onToggleDark={() => setDarkMode((d) => !d)}
      onUserUpdated={setUser}
      onConfigUpdated={setConfig}
      onLogout={handleLogout}
    />
  );
}
