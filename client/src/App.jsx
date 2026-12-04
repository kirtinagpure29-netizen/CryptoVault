import React, { useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar.jsx';
import { Navbar } from './components/layout/Navbar.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { RegisterPage } from './pages/auth/RegisterPage.jsx';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage.jsx';
import { EmailVerificationPage } from './pages/auth/EmailVerificationPage.jsx';
import { MainDashboardPage } from './pages/dashboard/MainDashboardPage.jsx';
import { ProfilePage } from './pages/dashboard/ProfilePage.jsx';
import { SettingsPage } from './pages/dashboard/SettingsPage.jsx';
import { clearAuthToken, member1Api, setAuthToken } from './services/api.js';
import { EncryptionStatusPage } from './pages/member4/EncryptionStatusPage.jsx';
import { DecryptionPage } from './pages/member4/DecryptionPage.jsx';
import { PasskeyVerificationPage } from './pages/member4/PasskeyVerificationPage.jsx';
import { IntegrityVerificationPage } from './pages/member4/IntegrityVerificationPage.jsx';
import { BlockchainHistoryPage } from './pages/member4/BlockchainHistoryPage.jsx';
import { SecurityLogsPage } from './pages/member4/SecurityLogsPage.jsx';
import { VersionRecoveryPage } from './pages/member4/VersionRecoveryPage.jsx';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [publicView, setPublicView] = useState('landing'); // 'landing' | 'auth'
  const [authView, setAuthView] = useState('login'); // 'login' | 'register' | 'forgot-password' | 'email-verification'
  const [hasUsers, setHasUsers] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const [previewOtp, setPreviewOtp] = useState('');

  const [activePage, setActivePage] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);

  const [user, setUser] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [activities, setActivities] = useState([]);
  const [settings, setSettings] = useState({
    twoFactorEnabled: true,
    loginAlerts: true,
    weeklySecurityDigest: true,
    sessionTimeoutMinutes: '30',
  });

  const refreshBootstrapStatus = async () => {
    try {
      const status = await member1Api.getBootstrapStatus();
      setHasUsers(Boolean(status.hasUsers));
    } catch {
      setHasUsers(false);
    }
  };

  useEffect(() => {
    refreshBootstrapStatus();
  }, []);

  const loadDashboard = async () => {
    setIsLoadingDashboard(true);
    try {
      const payload = await member1Api.getDashboard();
      setUser(payload.user);
      setSessions(payload.sessions || []);
      setActivities(payload.activities || []);
      if (payload.settings) {
        setSettings(payload.settings);
      }
    } finally {
      setIsLoadingDashboard(false);
    }
  };

  const handleAuthSuccess = async ({ token, user: authedUser }) => {
    setAuthToken(token);
    setUser(authedUser);
    setIsAuthenticated(true);
    setActivePage('dashboard');
    await loadDashboard();
  };

  const handleRegisterSuccess = (email, otp) => {
    setPendingEmail(email);
    setPreviewOtp(otp);
    setHasUsers(true);
    setAuthView('email-verification');
  };

  const handleRequireVerification = (email, otp) => {
    setPendingEmail(email);
    setPreviewOtp(otp);
    setAuthView('email-verification');
  };

  const handleSignOut = async () => {
    try {
      await member1Api.logout();
    } catch {
      // ignore if session already cleared
    }
    clearAuthToken();
    setIsAuthenticated(false);
    setUser(null);
    setSessions([]);
    setActivities([]);
    setPublicView('landing');
    setAuthView('login');
    setMobileMenuOpen(false);
    refreshBootstrapStatus();
  };

  // Unauthenticated Experience: Intro Landing Page -> Auth Pages (No Sidebar)
  if (!isAuthenticated || !user) {
    if (publicView === 'landing') {
      return (
        <LandingPage
          onSignIn={() => {
            setAuthView('login');
            setPublicView('auth');
          }}
          onGetStarted={() => {
            setAuthView('register');
            setPublicView('auth');
          }}
        />
      );
    }

    if (authView === 'register') {
      return (
        <RegisterPage
          onNavigateAuth={setAuthView}
          onBackHome={() => setPublicView('landing')}
          onRegisterSuccess={handleRegisterSuccess}
        />
      );
    }
    if (authView === 'forgot-password') {
      return (
        <ForgotPasswordPage
          onNavigateAuth={setAuthView}
          onBackHome={() => setPublicView('landing')}
        />
      );
    }
    if (authView === 'email-verification') {
      return (
        <EmailVerificationPage
          email={pendingEmail}
          initialPreviewOtp={previewOtp}
          onNavigateAuth={setAuthView}
          onBackHome={() => setPublicView('landing')}
          onVerified={handleAuthSuccess}
        />
      );
    }
    return (
      <LoginPage
        hasUsers={hasUsers}
        onNavigateAuth={setAuthView}
        onBackHome={() => setPublicView('landing')}
        onLoginSuccess={handleAuthSuccess}
        onRequireVerification={handleRequireVerification}
      />
    );
  }

  // Authenticated Workspace (Sidebar + Navbar + Dashboard Pages)
  return (
    <div className="min-h-screen app-canvas-bg text-[#F3F4F6] flex">
      <Sidebar
        activePage={activePage}
        user={user}
        onNavigate={setActivePage}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          activePage={activePage}
          user={user}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setActivePage}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-7">
          {activePage === 'dashboard' && (
            <MainDashboardPage
              user={user}
              sessions={sessions}
              activities={activities}
              searchQuery={searchQuery}
              isLoading={isLoadingDashboard}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'profile' && (
            <ProfilePage
              user={user}
              sessions={sessions}
              onProfileUpdated={async (updatedUser) => {
                setUser(updatedUser);
                await loadDashboard();
              }}
              onSessionRevoked={async () => {
                await loadDashboard();
              }}
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              settings={settings}
              onSettingsUpdated={async ({ settings: nextSettings, user: nextUser }) => {
                if (nextSettings) setSettings(nextSettings);
                if (nextUser) setUser(nextUser);
                await loadDashboard();
              }}
              onPasswordChanged={loadDashboard}
              onAccountDeleted={() => {
                clearAuthToken();
                setIsAuthenticated(false);
                setUser(null);
                setPublicView('landing');
                setAuthView('login');
                refreshBootstrapStatus();
              }}
            />
          )}

          {activePage === 'encryption-status' && <EncryptionStatusPage />}
          {activePage === 'decryption' && <DecryptionPage />}
          {activePage === 'passkey-verify' && <PasskeyVerificationPage />}
          {activePage === 'integrity-verify' && <IntegrityVerificationPage />}
          {activePage === 'blockchain-history' && <BlockchainHistoryPage />}
          {activePage === 'security-logs' && <SecurityLogsPage />}
          {activePage === 'version-recovery' && <VersionRecoveryPage />}
        </main>
      </div>
    </div>
  );
}