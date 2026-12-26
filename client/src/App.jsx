import React, {useEffect, useState, useRef} from 'react';
import {
  FILE_NAV_ITEMS,
  SECURITY_ITEMS,
  SHARING_ITEMS,
  Sidebar,
} from './components/layout/Sidebar.jsx';
import { Navbar } from './components/layout/Navbar.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { RegisterPage } from './pages/auth/RegisterPage.jsx';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage.jsx';
import { EmailVerificationPage } from './pages/auth/EmailVerificationPage.jsx';
import { MainDashboardPage } from './pages/dashboard/MainDashboardPage.jsx';
import { ProfilePage } from './pages/dashboard/ProfilePage.jsx';
import { SettingsPage } from './pages/dashboard/SettingsPage.jsx';
import { clearAuthToken, fileApi, getAuthToken, member1Api, setAuthToken } from './services/api.js';

// Security & Blockchain Module
import { EncryptionStatusPage } from './pages/member4/EncryptionStatusPage.jsx';
import { DecryptionPage } from './pages/member4/DecryptionPage.jsx';
import { PasskeyVerificationPage } from './pages/member4/PasskeyVerificationPage.jsx';
import { IntegrityVerificationPage } from './pages/member4/IntegrityVerificationPage.jsx';
import { BlockchainHistoryPage } from './pages/member4/BlockchainHistoryPage.jsx';
import { SecurityLogsPage } from './pages/member4/SecurityLogsPage.jsx';
import { VersionRecoveryPage } from './pages/member4/VersionRecoveryPage.jsx';
import { PasskeyVaultPage } from './pages/security/PasskeyVaultPage.jsx';

// File Management Module
import FileUploadPage from './pages/file-management/FileUploadPage.jsx';
import SelectFilesManualPage from './pages/file-management/SelectFilesManualPage.jsx';
import SelectAllFilesPage from './pages/file-management/SelectAllFilesPage.jsx';
import MyFilesPage from './pages/file-management/MyFilesPage.jsx';
import FileDetailsPage from './pages/file-management/FileDetailsPage.jsx';
import FilePreviewPage from './pages/file-management/FilePreviewPage.jsx';
import DownloadConfirmationPage from './pages/file-management/DownloadConfirmationPage.jsx';
import DeleteConfirmationPage from './pages/file-management/DeleteConfirmationPage.jsx';

// Secure File Sharing Module
import { ShareFilePage } from './pages/sharing/ShareFilePage';
import { ShareWithEmailPage } from './pages/sharing/ShareWithEmailPage';
import { AccessPermissionsPage } from './pages/sharing/AccessPermissionsPage';
import { SharedByMePage } from './pages/sharing/SharedByMePage';
import { SharedWithMePage } from './pages/sharing/SharedWithMePage';
import { AccessHistoryPage } from './pages/sharing/AccessHistoryPage';
import { RevokeAccessPage } from './pages/sharing/RevokeAccessPage';

const ACCOUNT_TABS = [
  { id: 'profile', label: 'Profile & Sessions' },
  { id: 'settings', label: 'Security Settings' },
];

const FILE_DETAIL_PAGES = [
  'file-details',
  'file-preview',
  'download-confirm',
  'delete-confirm',
];

export default function App() {
  const handleBulkRecoveryUpdate = async (updates) => {
    const valid = updates.filter((u) => u.mongoId);
    if (valid.length > 0) {
      const res = await fileApi.updateBulkRecovery(valid);
      if (res?.files) {
        setVaultFiles(res.files);
        setSelectedFile(
          (prev) => res.files.find((f) => f.id === prev?.id) || res.files[0] || null
        );
      }
    }
  };

  const initialViewParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('view')
      : null;
  const initialResetTokenParam = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('resetToken') : null;
  const initialShareIdParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('shareId')
      : null;

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isRestoringSession, setIsRestoringSession] = useState(() => Boolean(getAuthToken()) && !initialResetTokenParam);
  const [publicView, setPublicView] = useState(
    (initialViewParam === 'shared-with-me' || initialResetTokenParam) ? 'auth' : 'landing'
  );
  const [authView, setAuthView] = useState(initialResetTokenParam ? 'forgot-password' : 'login');
  const [postLoginPage, setPostLoginPage] = useState(
    initialViewParam === 'shared-with-me' ? 'shared-with-me' : 'dashboard'
  );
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

  const [vaultFiles, setVaultFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);

  const loadVaultFiles = async () => {
    try {
      const data = await fileApi.listFiles();
      const list = data.files || [];
      setVaultFiles(list);
      setSelectedFile((prev) => prev || list[0] || null);
    } catch {
      // fallback if server not reachable
    }
  };

  const handleAddUploadedFiles = (newFiles) => {
    setVaultFiles((prev) => [...newFiles, ...prev]);
    if (newFiles?.length) {
      setSelectedFile(newFiles[0]);
    }
  };

  const handleUpdateFile = async (updatedFile) => {
    if (updatedFile?.mongoId) {
      try {
        const res = await fileApi.verifyAirp(updatedFile.mongoId);
        if (res?.file) updatedFile = res.file;
      } catch {
        // keep local state if needed
      }
    }
    setSelectedFile(updatedFile);
    setVaultFiles((prev) =>
      prev.map((item) => (item.id === updatedFile.id ? updatedFile : item))
    );
  };

  const handleDeleteFile = async (fileId) => {
    const target = vaultFiles.find((item) => item.id === fileId);
    if (target?.mongoId) {
      await fileApi.deleteFile(target.mongoId).catch(() => {});
    }
    setVaultFiles((prev) => {
      const remaining = prev.filter((item) => item.id !== fileId);
      setSelectedFile(remaining[0] || null);
      return remaining;
    });
  };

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
    if (initialResetTokenParam || !getAuthToken()) return;

    let cancelled = false;
    setIsRestoringSession(true);
    member1Api
      .getDashboard()
      .then(async (payload) => {
        if (cancelled) return;
        setUser(payload.user);
        setSessions(payload.sessions || []);
        setActivities(payload.activities || []);
        if (payload.settings) {
          setSettings(payload.settings);
        }
        setIsAuthenticated(true);
        setActivePage(initialViewParam === 'shared-with-me' ? 'shared-with-me' : 'dashboard');
        if (window.location.search) {
          window.history.replaceState({}, '', window.location.pathname);
        }
        await loadVaultFiles();
      })
      .catch(() => {
        if (cancelled) return;
        clearAuthToken();
        setIsAuthenticated(false);
        setUser(null);
      })
      .finally(() => {
        if (!cancelled) setIsRestoringSession(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const loadDashboard = async () => {
    setIsLoadingDashboard(true);
    try {
      const payload = await member1Api.getDashboard();
      setUser(payload.user);
      await loadVaultFiles();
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
    setSearchQuery('');
    setActivePage(postLoginPage || 'dashboard');
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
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
    setSearchQuery('');
    setPostLoginPage('dashboard');
    setPublicView('landing');
    setAuthView('login');
    setMobileMenuOpen(false);
    refreshBootstrapStatus();
  };

  if (isRestoringSession) {
    return (
      <div className="min-h-screen app-canvas-bg text-[#F3F4F6] flex items-center justify-center px-4">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 mx-auto rounded-full border-2 border-[#3B82F6] border-t-transparent animate-spin" />
          <p className="text-sm text-[#9CA3AF]">Restoring your CryptoVault session...</p>
        </div>
      </div>
    );
  }

  // Idle Session Timeout enforcement (uses Settings -> sessionTimeoutMinutes)
  const signOutRef = useRef(handleSignOut);
  signOutRef.current = handleSignOut;

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const minutes = Number(settings?.sessionTimeoutMinutes) || 30;
    const timeoutMs = Math.max(1, minutes) * 60 * 1000;
    let timerId;

    const resetTimer = () => {
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(() => {
        signOutRef.current?.();
      }, timeoutMs);
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (timerId) clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [isAuthenticated, settings?.sessionTimeoutMinutes]);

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
          initialResetToken={initialResetTokenParam || ''}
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

  const isFilesHub =
    FILE_NAV_ITEMS.some((i) => i.id === activePage) ||
    FILE_DETAIL_PAGES.includes(activePage);
  const isSharingHub = SHARING_ITEMS.some((i) => i.id === activePage);
  const isSecurityHub = SECURITY_ITEMS.some((i) => i.id === activePage);
  const isAccountHub = ACCOUNT_TABS.some((i) => i.id === activePage);

  const activeHubTabs = isFilesHub
    ? FILE_NAV_ITEMS
    : isSharingHub
    ? SHARING_ITEMS
    : isSecurityHub
    ? SECURITY_ITEMS
    : isAccountHub
    ? ACCOUNT_TABS
    : null;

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

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeHubTabs && (
            <div className="mb-6 flex flex-wrap items-center gap-1.5 p-1.5 rounded-[12px] bg-[#131720] border border-white/[0.08] w-fit max-w-full overflow-x-auto">
              {activeHubTabs.map((tab) => {
                const isTabActive =
                  activePage === tab.id ||
                  (tab.id === 'files' && FILE_DETAIL_PAGES.includes(activePage));
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivePage(tab.id)}
                    className={`px-3.5 py-1.5 rounded-[8px] text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                      isTabActive
                        ? 'bg-[#1A202C] text-[#F3F4F6] font-semibold border border-white/[0.08]'
                        : 'text-[#9CA3AF] border border-transparent hover:text-[#F3F4F6] hover:bg-[#1A202C]/45'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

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
                setSearchQuery('');
                setPostLoginPage('dashboard');
                setPublicView('landing');
                setAuthView('login');
                refreshBootstrapStatus();
              }}
            />
          )}

          {/* Security & Blockchain Module */}
          {activePage === 'encryption-status' && <EncryptionStatusPage />}
          {activePage === 'decryption' && <DecryptionPage />}
          {activePage === 'passkey-verify' && <PasskeyVerificationPage />}
          {activePage === 'integrity-verify' && <IntegrityVerificationPage />}
          {activePage === 'blockchain-history' && <BlockchainHistoryPage />}
          {activePage === 'security-logs' && <SecurityLogsPage />}
          {activePage === 'version-recovery' && <VersionRecoveryPage />}
          {activePage === 'passkey-vault' && <PasskeyVaultPage files={vaultFiles} />}

          {/* File Management Module */}
          {activePage === 'upload' && (
            <FileUploadPage
              onNavigate={setActivePage}
              onUploadComplete={handleAddUploadedFiles}
            />
          )}

          {activePage === 'select-manual' && (
            <SelectFilesManualPage
              files={vaultFiles}
              onNavigate={setActivePage}
              onSaveSelection={handleBulkRecoveryUpdate}
            />
          )}

          {activePage === 'select-all' && (
            <SelectAllFilesPage
              files={vaultFiles}
              onNavigate={setActivePage}
              onConfirmSelectAll={handleBulkRecoveryUpdate}
            />
          )}

          {activePage === 'files' && (
            <MyFilesPage
              files={vaultFiles}
              onNavigate={setActivePage}
              onSelectFile={setSelectedFile}
            />
          )}

          {activePage === 'file-details' && (
            <FileDetailsPage
              file={selectedFile}
              onNavigate={setActivePage}
              onUpdateFile={handleUpdateFile}
            />
          )}

          {activePage === 'file-preview' && (
            <FilePreviewPage file={selectedFile} onNavigate={setActivePage} />
          )}

          {activePage === 'download-confirm' && (
            <DownloadConfirmationPage
              file={selectedFile}
              onNavigate={setActivePage}
              onUpdateFile={handleUpdateFile}
            />
          )}

          {activePage === 'delete-confirm' && (
            <DeleteConfirmationPage
              file={selectedFile}
              onNavigate={setActivePage}
              onDeleteFile={handleDeleteFile}
            />
          )}

          {/* Secure File Sharing Module */}
          {activePage === 'share-file' && (
            <ShareFilePage files={vaultFiles} onNavigate={setActivePage} isRefreshing={false} />
          )}
          {activePage === 'share-with-email' && (
            <ShareWithEmailPage files={vaultFiles} onNavigate={setActivePage} isRefreshing={false} />
          )}
          {activePage === 'access-permissions' && <AccessPermissionsPage isRefreshing={false} />}
          {activePage === 'shared-by-me' && <SharedByMePage isRefreshing={false} />}
          {activePage === 'shared-with-me' && (
            <SharedWithMePage isRefreshing={false} initialShareId={initialShareIdParam} />
          )}
          {activePage === 'access-history' && <AccessHistoryPage isRefreshing={false} />}
          {activePage === 'revoke-access' && <RevokeAccessPage isRefreshing={false} />}
        </main>
      </div>
    </div>
  );
}

