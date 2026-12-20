import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CATEGORY_LIST, getCategoryMeta } from '../constants/categories';
import { LIMITS } from '../constants/defaults';
import {
  DEMO_BUSINESSES,
  DEMO_PEOPLE,
  DEMO_QR_TARGETS,
  TRENDING_CARDS,
} from '../constants/demoDirectory';
import { formatINR, formatShortDate, toneLabel } from '../lib/format';
import { evaluatePurchase } from '../lib/scoring';
import { detectSensitiveText } from '../lib/validation';
import { SourceBadge, VerdictBadge } from './Badges';
import { AlertIcon, CategoryGlyph, SettingsIcon, ShieldIcon, SparkIcon, WalletIcon } from './Icons';
import type {
  AppView,
  AssessmentResult,
  CategoryId,
  MomSettings,
  NeedType,
  Tone,
  Transaction,
} from '../types/mom';

interface DemoPayViewProps {
  settings: MomSettings;
  momEnabled: boolean | null;
  transactions: Transaction[];
  remainingBudget: number;
  savedWithMom: number;
  startOnProfile?: boolean;
  onConsumedStartOnProfile?: () => void;
  onToneChange: (tone: Tone) => void;
  onEnableMom: () => void;
  onDismissMom: () => void;
  onAnalyzed: (result: AssessmentResult) => void;
  onSaveTransaction: (result: AssessmentResult) => { status: 'saved' | 'duplicate' };
  onSkipped: (amount: number, merchant: string) => void;
  onNavigate: (view: AppView) => void;
  onCopyDemoShare: () => void;
}

type DemoScreen =
  | 'home'
  | 'profile'
  | 'new-payment'
  | 'businesses'
  | 'qr'
  | 'amount'
  | 'mom-check'
  | 'receipt'
  | 'paused';

interface RecipientDraft {
  name: string;
  subtitle: string;
  initials: string;
  color: string;
  bg?: string;
  category: CategoryId;
  amount: string;
  need: NeedType;
  reason: string;
}

const QUICK_REASONS = [
  { id: 'none', label: 'No reason', value: '' },
  { id: 'friends', label: 'Friends coming over', value: 'Friends are coming over tonight' },
  { id: 'lunch', label: 'Skipped lunch', value: 'Skipped lunch at office' },
  { id: 'urgent', label: 'Emergency / urgent', value: 'Urgent medical emergency' },
  { id: 'bored', label: 'Just craving / bored', value: 'Bored scrolling late night' },
];

export function DemoPayView({
  settings,
  momEnabled,
  transactions,
  remainingBudget,
  savedWithMom,
  startOnProfile = false,
  onConsumedStartOnProfile,
  onToneChange,
  onEnableMom,
  onDismissMom,
  onAnalyzed,
  onSaveTransaction,
  onSkipped,
  onNavigate,
  onCopyDemoShare,
}: DemoPayViewProps) {
  const [screen, setScreen] = useState<DemoScreen>(startOnProfile ? 'profile' : 'home');
  const [showAllPeople, setShowAllPeople] = useState(false);
  const [showAllBiz, setShowAllBiz] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [activeAssessment, setActiveAssessment] = useState<AssessmentResult | null>(null);
  const [savedOnce, setSavedOnce] = useState(false);
  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [receiptRef] = useState(() => `TXN${String(Date.now()).slice(-6)}`);
  const [recipient, setRecipient] = useState<RecipientDraft>({
    name: 'Zepto',
    subtitle: 'Snacks & treats · Demo',
    initials: 'Z',
    color: '#6b21a8',
    bg: '#f3e8ff',
    category: 'snacks',
    amount: '400',
    need: 'want',
    reason: '',
  });

  useEffect(() => {
    if (!startOnProfile) return;
    setScreen('profile');
    onConsumedStartOnProfile?.();
  }, [startOnProfile, onConsumedStartOnProfile]);

  useEffect(() => {
    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    if (screen !== 'qr') {
      stopStream();
      setCameraState('idle');
      setCameraError(null);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraState('error');
      setCameraError('Camera is unavailable in this browser. Pick a QR merchant below.');
      return;
    }

    let cancelled = false;
    setCameraState('starting');
    setCameraError(null);

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraState('active');
      })
      .catch(() => {
        if (cancelled) return;
        setCameraState('error');
        setCameraError('Camera permission denied or no camera found. Pick a merchant below.');
      });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [screen]);

  const visiblePeople = showAllPeople ? DEMO_PEOPLE : DEMO_PEOPLE.slice(0, 11);
  const visibleBusinesses = showAllBiz ? DEMO_BUSINESSES : DEMO_BUSINESSES.slice(0, 7);
  const recentThree = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 3),
    [transactions]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredPeople = useMemo(
    () =>
      DEMO_PEOPLE.filter(
        (p) =>
          !normalizedQuery ||
          p.name.toLowerCase().includes(normalizedQuery) ||
          p.phone.toLowerCase().includes(normalizedQuery)
      ),
    [normalizedQuery]
  );

  const filteredBusinesses = useMemo(
    () =>
      DEMO_BUSINESSES.filter(
        (b) =>
          !normalizedQuery ||
          b.name.toLowerCase().includes(normalizedQuery) ||
          b.subtitle.toLowerCase().includes(normalizedQuery)
      ),
    [normalizedQuery]
  );

  const liveAssessment = useMemo(() => {
    if (screen !== 'mom-check') return null;
    const numericAmount = Number(recipient.amount);
    if (!recipient.name.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) return null;
    return evaluatePurchase(
      {
        merchant: recipient.name.trim(),
        amount: numericAmount,
        category: recipient.category,
        need: recipient.need,
        frequency:
          recipient.category === 'snacks' || recipient.category === 'food' ? 'weekly' : 'first',
        reason: recipient.reason.trim(),
        alreadyBought: false,
      },
      { settings, transactions }
    );
  }, [screen, recipient, settings, transactions]);

  const currentAssessment = liveAssessment ?? activeAssessment;

  function openAmountScreen(draft: RecipientDraft) {
    setRecipient(draft);
    setError(null);
    setSavedOnce(false);
    setScreen('amount');
  }

  function handleProceedToMom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = recipient.name.trim();
    const numericAmount = Number(recipient.amount);

    if (!cleanName) {
      setError('Enter a recipient or merchant name.');
      return;
    }
    if (
      !Number.isFinite(numericAmount) ||
      numericAmount < LIMITS.amountMin ||
      numericAmount > LIMITS.amountMax
    ) {
      setError(
        `Enter a demo amount between ₹${LIMITS.amountMin} and ₹${LIMITS.amountMax.toLocaleString('en-IN')}.`
      );
      return;
    }
    const sensitive = detectSensitiveText(cleanName) ?? detectSensitiveText(recipient.reason);
    if (sensitive) {
      setError(sensitive);
      return;
    }

    setError(null);
    const evaluation = evaluatePurchase(
      {
        merchant: cleanName,
        amount: numericAmount,
        category: recipient.category,
        need: recipient.need,
        frequency:
          recipient.category === 'snacks' || recipient.category === 'food' ? 'weekly' : 'first',
        reason: recipient.reason.trim(),
        alreadyBought: false,
      },
      { settings, transactions }
    );
    setActiveAssessment(evaluation);
    setSavedOnce(false);
    onAnalyzed(evaluation);
    setScreen('mom-check');
  }

  function handleSimulatePay() {
    if (!currentAssessment) return;
    const finalResult: AssessmentResult = {
      ...currentAssessment,
      input: { ...currentAssessment.input, alreadyBought: true },
    };
    onAnalyzed(finalResult);
    if (!savedOnce) {
      onSaveTransaction(finalResult);
      setSavedOnce(true);
    }
    setActiveAssessment(finalResult);
    setScreen('receipt');
  }

  function handlePauseAndSkip() {
    const amount = Number(recipient.amount) || 0;
    onSkipped(amount, recipient.name.trim() || 'merchant');
    setScreen('paused');
  }

  return (
    <div className="pure-app-screens">
      {/* SCREEN 1: HOME */}
      {screen === 'home' && (
        <>
          <div className="gpay-scroll">
            <div className="gpay-home-hero">
              <div className="gpay-home-topbar">
                <button
                  type="button"
                  className="gpay-icon-btn"
                  aria-label="Scan QR demo"
                  onClick={() => setScreen('qr')}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                    <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                    <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                    <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                    <rect x="8" y="8" width="8" height="8" rx="1" />
                  </svg>
                </button>

                <div className="gpay-wordmark">
                  <span className="gpay-wordmark-badge" aria-hidden="true">
                    M
                  </span>
                  <span>Google Pay</span>
                </div>

                <button
                  type="button"
                  className="gpay-avatar-btn"
                  aria-label="Open Demo Profile"
                  onClick={() => setScreen('profile')}
                >
                  D
                </button>
              </div>

              <div className="gpay-hero-stage">
                <svg
                  className="gpay-hero-art"
                  viewBox="0 0 360 112"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="76" cy="52" r="24" fill="#d2e3fc" />
                  <circle cx="76" cy="45" r="9" fill="#5f6368" />
                  <path d="M58 70c3-10 33-10 36 0" fill="#1a73e8" />
                  <circle cx="180" cy="42" r="26" fill="#ceead6" />
                  <rect x="169" y="27" width="22" height="30" rx="4" fill="#188038" />
                  <path
                    d="M175 42l4 4 7-8"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="284" cy="52" r="24" fill="#fde293" />
                  <circle cx="284" cy="45" r="9" fill="#b06000" />
                  <path d="M266 70c3-10 33-10 36 0" fill="#ea4335" />
                </svg>

                <button
                  type="button"
                  className="gpay-hero-camera-btn"
                  onClick={() => setScreen('qr')}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  <span>Scan any QR</span>
                </button>
              </div>
            </div>

            <div className="gpay-home-sheet">
              {momEnabled === null ? (
                <div className="pure-consent-strip" role="region" aria-label="Turn on Mom AI">
                  <div>
                    <strong>Turn on Mom AI?</strong>
                    <span>Local-only pause checks. Never asks for PIN/OTP.</span>
                  </div>
                  <div className="pure-consent-btns">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={onDismissMom}
                    >
                      Not now
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={onEnableMom}
                    >
                      Enable Mom AI
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="gpay-mom-strip pure-strip-btn"
                  onClick={() => onNavigate('settings')}
                >
                  <span>
                    {momEnabled
                      ? `Mom AI · ${toneLabel(settings.tone)} mode`
                      : 'Mom AI paused · Tap to enable'}
                  </span>
                  <span>{formatINR(remainingBudget)} left</span>
                </button>
              )}

              {/* People */}
              <section aria-label="Demo people">
                <div className="gpay-section-head">
                  <h3>People</h3>
                </div>
                <div className="gpay-circle-grid">
                  {visiblePeople.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      className="gpay-circle-tile"
                      onClick={() =>
                        openAmountScreen({
                          name: person.name,
                          subtitle: `${person.phone} · Demo contact`,
                          initials: person.initials,
                          color: person.color,
                          category: person.category,
                          amount: String(person.suggestedAmount),
                          need: person.defaultNeed,
                          reason: person.sampleNote ?? '',
                        })
                      }
                    >
                      <span
                        className="gpay-circle-avatar"
                        style={{ background: person.color }}
                      >
                        {person.initials}
                      </span>
                      <span className="gpay-circle-label">{person.name}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="gpay-circle-tile"
                    onClick={() => setShowAllPeople((prev) => !prev)}
                  >
                    <span className="gpay-circle-avatar more" aria-hidden="true">
                      {showAllPeople ? '▲' : '▼'}
                    </span>
                    <span className="gpay-circle-label">
                      {showAllPeople ? 'Show Less' : 'Show More'}
                    </span>
                  </button>
                </div>
              </section>

              {/* Businesses and Bills */}
              <section aria-label="Businesses and bills">
                <div className="gpay-section-head">
                  <h3>Businesses and Bills</h3>
                  <button
                    type="button"
                    className="gpay-explore-btn"
                    onClick={() => {
                      setSearchQuery('');
                      setScreen('businesses');
                    }}
                  >
                    Explore
                  </button>
                </div>
                <div className="gpay-circle-grid">
                  {visibleBusinesses.map((biz) => (
                    <button
                      key={biz.id}
                      type="button"
                      className="gpay-circle-tile"
                      onClick={() =>
                        openAmountScreen({
                          name: biz.name,
                          subtitle: `${biz.subtitle} · Demo`,
                          initials: biz.initials,
                          color: biz.color,
                          bg: biz.bg,
                          category: biz.category,
                          amount: String(biz.suggestedAmount),
                          need: biz.defaultNeed,
                          reason: '',
                        })
                      }
                    >
                      <span
                        className="gpay-circle-avatar biz"
                        style={{ background: biz.bg, color: biz.color }}
                      >
                        {biz.initials}
                      </span>
                      <span className="gpay-circle-label">{biz.name}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="gpay-circle-tile"
                    onClick={() => setShowAllBiz((prev) => !prev)}
                  >
                    <span className="gpay-circle-avatar more" aria-hidden="true">
                      {showAllBiz ? '▲' : '▼'}
                    </span>
                    <span className="gpay-circle-label">
                      {showAllBiz ? 'Show Less' : 'Show More'}
                    </span>
                  </button>
                </div>
              </section>

              {/* Recent Activity */}
              <section aria-label="Recent recorded activity">
                <div className="gpay-section-head">
                  <h3>Recent activity</h3>
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => onNavigate('history')}
                  >
                    See all
                  </button>
                </div>
                {recentThree.length === 0 ? (
                  <p className="disclaimer" style={{ textAlign: 'center', padding: '8px 0' }}>
                    No transactions recorded yet.
                  </p>
                ) : (
                  <div className="gpay-contact-list">
                    {recentThree.map((tx) => (
                      <div key={tx.id} className="pure-recent-row">
                        <span className="tx-icon" style={{ width: 38, height: 38 }}>
                          <CategoryGlyph category={tx.category} />
                        </span>
                        <div className="tx-main">
                          <div className="tx-title-line">
                            <strong style={{ fontSize: 13 }}>{tx.merchant}</strong>
                            <SourceBadge source={tx.source} />
                          </div>
                          <div className="tx-meta">{formatShortDate(tx.date)}</div>
                        </div>
                        <div className="tx-right">
                          <strong style={{ fontSize: 13 }}>{formatINR(tx.amount)}</strong>
                          <VerdictBadge verdict={tx.verdict} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>

          <button
            type="button"
            className="gpay-fab"
            onClick={() => {
              setSearchQuery('');
              setScreen('new-payment');
            }}
          >
            <span aria-hidden="true" style={{ fontSize: '18px', lineHeight: 1 }}>
              +
            </span>
            New payment
          </button>
        </>
      )}

      {/* SCREEN 2: PROFILE */}
      {screen === 'profile' && (
        <div className="gpay-scroll" style={{ paddingBottom: '28px' }}>
          <div className="gpay-sub-topbar">
            <button
              type="button"
              className="gpay-icon-btn"
              aria-label="Back to Home"
              onClick={() => setScreen('home')}
            >
              ←
            </button>
            <span style={{ width: '38px' }} aria-hidden="true" />
            <button
              type="button"
              className="gpay-icon-btn"
              aria-label="Settings menu"
              onClick={() => onNavigate('settings')}
            >
              ⋮
            </button>
          </div>

          <div className="gpay-profile-hero">
            <div>
              <h2 className="gpay-profile-name">Demo User</h2>
              <div className="gpay-profile-meta">+91 98000 XXXXX</div>
              <div className="gpay-profile-meta">demo.user@mompay</div>
              <div className="gpay-reward-row">
                <span aria-hidden="true">🏆</span>
                <span>{formatINR(savedWithMom)} Saved with Mom AI</span>
              </div>
            </div>
            <div className="gpay-profile-avatar-lg" aria-hidden="true">
              D
            </div>
          </div>

          <div className="gpay-profile-card">
            <div
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <strong style={{ fontSize: '12px', color: '#3c4043' }}>
                Demo payment setup 1/2
              </strong>
              <span style={{ fontSize: '11px', color: '#1a73e8', fontWeight: 600 }}>
                Simulated
              </span>
            </div>
            <div className="gpay-payment-methods">
              <div className="gpay-method-tile">
                <WalletIcon size={20} />
                <strong>Demo Bank</strong>
                <small>Simulated only</small>
              </div>
              <button
                type="button"
                className="gpay-method-tile"
                style={{ cursor: 'pointer' }}
                onClick={() => onNavigate('settings')}
              >
                <SparkIcon size={20} />
                <strong>Mom AI Plan</strong>
                <small>{formatINR(settings.budget)} / mo</small>
              </button>
            </div>
          </div>

          <div className="gpay-menu-list">
            <button
              type="button"
              className="gpay-menu-row"
              onClick={() => onNavigate('check')}
            >
              <span className="gpay-menu-left">
                <SparkIcon size={18} />
                <span>
                  <strong>Quick purchase check</strong>
                  <span className="gpay-menu-sub">Check before paying or log reflection</span>
                </span>
              </span>
              <span aria-hidden="true">›</span>
            </button>

            <button
              type="button"
              className="gpay-menu-row"
              onClick={() => onNavigate('history')}
            >
              <span className="gpay-menu-left">
                <WalletIcon size={18} />
                <span>
                  <strong>History &amp; insights</strong>
                  <span className="gpay-menu-sub">
                    {transactions.length} recorded transaction
                    {transactions.length === 1 ? '' : 's'} · Export CSV
                  </span>
                </span>
              </span>
              <span aria-hidden="true">›</span>
            </button>

            <button
              type="button"
              className="gpay-menu-row"
              onClick={() => onNavigate('settings')}
            >
              <span className="gpay-menu-left">
                <SettingsIcon size={18} />
                <span>
                  <strong>Mom AI Settings</strong>
                  <span className="gpay-menu-sub">
                    {toneLabel(settings.tone)} tone · Caution {settings.caution}/5
                  </span>
                </span>
              </span>
              <span aria-hidden="true">›</span>
            </button>

            <button type="button" className="gpay-menu-row" onClick={onCopyDemoShare}>
              <span className="gpay-menu-left">
                <SparkIcon size={18} />
                <span>
                  <strong>Share MomPay Demo</strong>
                  <span className="gpay-menu-sub">Copy local prototype note</span>
                </span>
              </span>
              <span style={{ color: '#1a73e8', fontSize: '12px', fontWeight: 600 }}>Share</span>
            </button>

            <div className="gpay-menu-row" style={{ cursor: 'default' }}>
              <span className="gpay-menu-left">
                <ShieldIcon size={18} />
                <span>
                  <strong>Help &amp; prototype notice</strong>
                  <span className="gpay-menu-sub">
                    No real bank, UPI, or PIN collection. Frontend demo only.
                  </span>
                </span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 3 & 4: NEW PAYMENT (PEOPLE & BILLS | BUSINESSES) */}
      {(screen === 'new-payment' || screen === 'businesses') && (
        <>
          <div className="gpay-sub-topbar">
            <button
              type="button"
              className="gpay-icon-btn"
              aria-label="Back to Home"
              onClick={() => setScreen('home')}
            >
              ←
            </button>
            <label htmlFor="gpay-search" className="sr-only">
              Search people, bills, or businesses
            </label>
            <input
              id="gpay-search"
              className="gpay-search-input"
              type="search"
              placeholder="Search name, bill, or merchant"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button
              type="button"
              className="gpay-icon-btn"
              aria-label="Scan QR demo"
              onClick={() => setScreen('qr')}
            >
              ⋮
            </button>
          </div>

          <div className="gpay-tabs" role="tablist" aria-label="Payment directory tabs">
            <button
              type="button"
              role="tab"
              aria-selected={screen === 'new-payment'}
              className={`gpay-tab ${screen === 'new-payment' ? 'active' : ''}`}
              onClick={() => setScreen('new-payment')}
            >
              People and bills
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={screen === 'businesses'}
              className={`gpay-tab ${screen === 'businesses' ? 'active' : ''}`}
              onClick={() => setScreen('businesses')}
            >
              Businesses
            </button>
          </div>

          {screen === 'new-payment' && (
            <div className="gpay-scroll gpay-pad" style={{ paddingBottom: '28px' }}>
              <div>
                <div className="gpay-section-head" style={{ marginBottom: '8px' }}>
                  <h3>Recharge and pay bills</h3>
                </div>
                <div className="gpay-action-pair">
                  <button
                    type="button"
                    className="gpay-action-card"
                    onClick={() =>
                      openAmountScreen({
                        name: 'Mobile Recharge',
                        subtitle: 'Prepaid / Postpaid · Demo bill',
                        initials: 'MR',
                        color: '#1a73e8',
                        bg: '#e8f0fe',
                        category: 'bills',
                        amount: '299',
                        need: 'need',
                        reason: 'Monthly mobile recharge',
                      })
                    }
                  >
                    Mobile Recharge
                  </button>
                  <button
                    type="button"
                    className="gpay-action-card"
                    onClick={() =>
                      openAmountScreen({
                        name: 'Electricity Bill',
                        subtitle: 'Utility payment · Demo bill',
                        initials: 'EB',
                        color: '#b06000',
                        bg: '#fef7e0',
                        category: 'bills',
                        amount: '1150',
                        need: 'need',
                        reason: 'Monthly electricity bill',
                      })
                    }
                  >
                    Bill Payment
                  </button>
                </div>
              </div>

              <div>
                <div className="gpay-section-head" style={{ marginBottom: '8px' }}>
                  <h3>Transfer Money</h3>
                </div>
                <div className="gpay-transfer-row">
                  {[
                    {
                      id: 'bank',
                      label: 'Bank transfer',
                      name: 'Demo Bank Contact',
                      cat: 'other' as CategoryId,
                      amt: '1000',
                      glyph: 'BK',
                    },
                    {
                      id: 'phone',
                      label: 'Phone number',
                      name: 'Phone Contact',
                      cat: 'other' as CategoryId,
                      amt: '500',
                      glyph: 'PH',
                    },
                    {
                      id: 'qr',
                      label: 'UPI ID or QR',
                      name: 'QR',
                      cat: 'snacks' as CategoryId,
                      amt: '400',
                      glyph: 'QR',
                    },
                    {
                      id: 'self',
                      label: 'Self-transfer',
                      name: 'My Savings Goal',
                      cat: 'other' as CategoryId,
                      amt: '1000',
                      glyph: 'SF',
                    },
                  ].map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      className="gpay-transfer-btn"
                      onClick={() => {
                        if (act.id === 'qr') {
                          setScreen('qr');
                          return;
                        }
                        openAmountScreen({
                          name: act.name,
                          subtitle: `${act.label} · Demo only`,
                          initials: act.glyph,
                          color: '#1a73e8',
                          bg: '#e8f0fe',
                          category: act.cat,
                          amount: act.amt,
                          need: act.id === 'self' ? 'need' : 'unsure',
                          reason: act.id === 'self' ? 'Moving toward savings goal' : '',
                        });
                      }}
                    >
                      <span className="gpay-transfer-ico">{act.glyph}</span>
                      <span>{act.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="gpay-contact-list">
                {filteredPeople.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    className="gpay-contact-row"
                    onClick={() =>
                      openAmountScreen({
                        name: person.name,
                        subtitle: `${person.phone} · Demo contact`,
                        initials: person.initials,
                        color: person.color,
                        category: person.category,
                        amount: String(person.suggestedAmount),
                        need: person.defaultNeed,
                        reason: person.sampleNote ?? '',
                      })
                    }
                  >
                    <span
                      className="gpay-contact-avatar"
                      style={{ background: person.color }}
                    >
                      {person.initials}
                    </span>
                    <span className="gpay-contact-info">
                      <strong>{person.name}</strong>
                      <span>{person.phone}</span>
                    </span>
                  </button>
                ))}
                {filteredPeople.length === 0 && (
                  <p className="disclaimer" style={{ textAlign: 'center', padding: '16px 0' }}>
                    No matching demo contacts.
                  </p>
                )}
              </div>
            </div>
          )}

          {screen === 'businesses' && (
            <div className="gpay-scroll gpay-pad" style={{ paddingBottom: '28px' }}>
              <div>
                <div className="gpay-section-head" style={{ marginBottom: '8px' }}>
                  <h3>Trending</h3>
                </div>
                <div className="gpay-trending-scroll">
                  {TRENDING_CARDS.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      className="gpay-trending-card"
                      style={{ background: card.bg }}
                      onClick={() =>
                        openAmountScreen({
                          name: card.merchant,
                          subtitle: `${card.badge} · Demo offer`,
                          initials: card.merchant.slice(0, 2).toUpperCase(),
                          color: '#ffffff',
                          bg: '#1b2444',
                          category: card.category,
                          amount: String(card.suggestedAmount),
                          need: card.defaultNeed,
                          reason: '',
                        })
                      }
                    >
                      <h4>{card.title}</h4>
                      <p>{card.subtitle}</p>
                      <span className="gpay-pill-cta">{card.cta}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="gpay-travel-strip">
                <div>
                  <strong style={{ display: 'block', fontSize: '13px' }}>
                    Trains &amp; Travel
                  </strong>
                  <span style={{ fontSize: '11px', color: '#5f6368' }}>
                    Check travel spend against your plan
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() =>
                    openAmountScreen({
                      name: 'IRCTC Trains',
                      subtitle: 'Travel booking · Demo',
                      initials: 'TR',
                      color: '#6d28d9',
                      bg: '#ede9fe',
                      category: 'transport',
                      amount: '850',
                      need: 'need',
                      reason: 'Planned travel booking',
                    })
                  }
                >
                  Check trip
                </button>
              </div>

              <div>
                <div className="gpay-section-head" style={{ marginBottom: '8px' }}>
                  <h3>Food</h3>
                </div>
                <button
                  type="button"
                  className="gpay-offer-banner food"
                  onClick={() =>
                    openAmountScreen({
                      name: 'Zomato',
                      subtitle: 'Food delivery · Demo',
                      initials: 'ZM',
                      color: '#b91c1c',
                      bg: '#fee2e2',
                      category: 'food',
                      amount: '320',
                      need: 'want',
                      reason: '',
                    })
                  }
                >
                  <h4>Ordering dinner or pizza tonight?</h4>
                  <p>Tap to run Mom AI&apos;s food-delivery pause check for ₹320.</p>
                  <span className="gpay-pill-cta">Order check</span>
                </button>
              </div>

              <div>
                <div className="gpay-section-head" style={{ marginBottom: '8px' }}>
                  <h3>Daily Essentials</h3>
                </div>
                <button
                  type="button"
                  className="gpay-offer-banner essentials"
                  onClick={() =>
                    openAmountScreen({
                      name: 'DMart',
                      subtitle: 'Groceries · Demo essential',
                      initials: 'DM',
                      color: '#15803d',
                      bg: '#dcfce7',
                      category: 'groceries',
                      amount: '1200',
                      need: 'need',
                      reason: 'Weekly pantry restock',
                    })
                  }
                >
                  <h4>Weekly groceries &amp; pantry staples</h4>
                  <p>Essential categories are protected — see how Mom AI scores ₹1,200.</p>
                  <span className="gpay-pill-cta">Check essentials</span>
                </button>
              </div>

              {normalizedQuery && (
                <div className="gpay-contact-list">
                  {filteredBusinesses.map((biz) => (
                    <button
                      key={biz.id}
                      type="button"
                      className="gpay-contact-row"
                      onClick={() =>
                        openAmountScreen({
                          name: biz.name,
                          subtitle: `${biz.subtitle} · Demo`,
                          initials: biz.initials,
                          color: biz.color,
                          bg: biz.bg,
                          category: biz.category,
                          amount: String(biz.suggestedAmount),
                          need: biz.defaultNeed,
                          reason: '',
                        })
                      }
                    >
                      <span
                        className="gpay-contact-avatar"
                        style={{ background: biz.bg, color: biz.color }}
                      >
                        {biz.initials}
                      </span>
                      <span className="gpay-contact-info">
                        <strong>{biz.name}</strong>
                        <span>{biz.subtitle}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* LIVE CAMERA QR SCANNER */}
      {screen === 'qr' && (
        <div className="gpay-scroll gpay-pad" style={{ paddingBottom: '24px' }}>
          <div className="gpay-sub-topbar" style={{ padding: 0 }}>
            <button
              type="button"
              className="gpay-icon-btn"
              aria-label="Back to Home"
              onClick={() => setScreen('home')}
            >
              ←
            </button>
            <strong style={{ fontSize: '15px' }}>Scan any QR code</strong>
            <span style={{ width: '38px' }} aria-hidden="true" />
          </div>

          <div className="gpay-qr-viewfinder">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`gpay-qr-video ${cameraState === 'active' ? 'visible' : ''}`}
            />
            <div className="gpay-qr-overlay">
              <div className="gpay-qr-box">
                <span className={cameraState === 'active' ? 'gpay-scan-line' : ''} />
              </div>
              {cameraState === 'starting' && (
                <div className="gpay-qr-status">Opening camera…</div>
              )}
              {cameraState === 'active' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    openAmountScreen({
                      name: 'Zepto',
                      subtitle: 'Scanned QR · Snacks & treats',
                      initials: 'Z',
                      color: '#6b21a8',
                      bg: '#f3e8ff',
                      category: 'snacks',
                      amount: '400',
                      need: 'want',
                      reason: '',
                    })
                  }
                >
                  Capture &amp; check with Mom AI
                </button>
              )}
              {cameraState === 'error' && (
                <div className="gpay-qr-status">{cameraError}</div>
              )}
            </div>
          </div>

          <div className="phone-section-title">Quick QR merchants</div>
          <div className="gpay-contact-list">
            {DEMO_QR_TARGETS.map((target) => (
              <button
                key={target.id}
                type="button"
                className="gpay-contact-row"
                onClick={() =>
                  openAmountScreen({
                    name: target.merchant,
                    subtitle: target.upiHandle,
                    initials: target.merchant.slice(0, 2).toUpperCase(),
                    color: '#1557b0',
                    bg: '#e8f0fe',
                    category: target.category,
                    amount: String(target.amount),
                    need: target.need,
                    reason: '',
                  })
                }
              >
                <span className="gpay-contact-avatar" style={{ background: '#1a73e8' }}>
                  QR
                </span>
                <span className="gpay-contact-info">
                  <strong>{target.label}</strong>
                  <span>
                    {target.upiHandle} · {formatINR(target.amount)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* AMOUNT COMPOSER (NO PIN / OTP) */}
      {screen === 'amount' && (
        <form className="gpay-scroll gpay-pad" onSubmit={handleProceedToMom} noValidate>
          <div className="gpay-sub-topbar" style={{ padding: 0 }}>
            <button
              type="button"
              className="gpay-icon-btn"
              aria-label="Back to Home"
              onClick={() => setScreen('home')}
            >
              ←
            </button>
            <strong style={{ fontSize: '15px' }}>Enter amount</strong>
            <span style={{ width: '38px' }} aria-hidden="true" />
          </div>

          <div className="gpay-pay-recipient">
            <span
              className="gpay-circle-avatar"
              style={{
                background: recipient.bg ?? recipient.color,
                color: recipient.bg ? recipient.color : '#fff',
                width: '56px',
                height: '56px',
                fontSize: '20px',
              }}
            >
              {recipient.initials}
            </span>
            <strong style={{ fontSize: '16px', marginTop: '4px' }}>
              Paying {recipient.name}
            </strong>
            <span style={{ fontSize: '12px', color: '#5f6368' }}>{recipient.subtitle}</span>
          </div>

          <div className="demo-amount-box">
            <label htmlFor="demo-amount" className="sr-only">
              Demo amount in INR
            </label>
            <span className="demo-rupee" aria-hidden="true">
              ₹
            </span>
            <input
              id="demo-amount"
              type="number"
              min={LIMITS.amountMin}
              max={LIMITS.amountMax}
              step="1"
              inputMode="decimal"
              value={recipient.amount}
              onChange={(e) => {
                setRecipient((prev) => ({ ...prev, amount: e.target.value }));
                setError(null);
              }}
              aria-label="Demo payment amount in INR"
            />
          </div>

          <div className="form-grid" style={{ gap: '10px', gridTemplateColumns: '1fr 1fr' }}>
            <div className="field">
              <label htmlFor="demo-category">Category</label>
              <select
                id="demo-category"
                value={recipient.category}
                onChange={(e) =>
                  setRecipient((prev) => ({
                    ...prev,
                    category: e.target.value as CategoryId,
                  }))
                }
              >
                {CATEGORY_LIST.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="demo-need">Need or want?</label>
              <select
                id="demo-need"
                value={recipient.need}
                onChange={(e) =>
                  setRecipient((prev) => ({ ...prev, need: e.target.value as NeedType }))
                }
              >
                <option value="need">Need</option>
                <option value="unsure">Unsure</option>
                <option value="want">Want</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="field-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            Proceed to Demo Pay ({formatINR(Number(recipient.amount) || 0)})
          </button>

          <div className="phone-disclaimer" style={{ margin: 0 }}>
            <ShieldIcon size={14} />
            <span>Frontend demo only — no real bank, UPI, or PIN.</span>
          </div>
        </form>
      )}

      {/* MOM AI QUICK PAUSE SHEET */}
      {screen === 'mom-check' && currentAssessment && (
        <div
          className="gpay-scroll gpay-pad mom-sheet"
          style={{ marginTop: 0 }}
          aria-live="polite"
        >
          <div className="mom-sheet-handle" aria-hidden="true" />
          <div className="mom-sheet-header">
            <div className="mom-identity">
              <div className="mom-avatar" aria-hidden="true">
                M
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '14px' }}>
                  Mom AI · Quick Pause
                </strong>
                <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
                  {currentAssessment.merchant} · {formatINR(currentAssessment.amount)} ·{' '}
                  {getCategoryMeta(currentAssessment.category).shortLabel}
                </span>
              </div>
            </div>
            <VerdictBadge verdict={currentAssessment.verdict} score={currentAssessment.score} />
          </div>

          {momEnabled === false && (
            <div className="advisory-note">
              <AlertIcon size={15} />
              <span>
                Mom AI is paused.{' '}
                <button type="button" className="btn-link" onClick={onEnableMom}>
                  Enable
                </button>
              </span>
            </div>
          )}

          <p className="mom-sheet-quote">“{currentAssessment.message}”</p>

          <div className="demo-chips-row" role="group" aria-label="Mom tone">
            {(['gentle', 'balanced', 'strict'] as Tone[]).map((t) => (
              <button
                key={t}
                type="button"
                className={`demo-chip-btn ${settings.tone === t ? 'active' : ''}`}
                onClick={() => onToneChange(t)}
              >
                {toneLabel(t)}
              </button>
            ))}
          </div>

          <div>
            <div className="phone-section-title" style={{ marginBottom: '6px' }}>
              Context (updates score live):
            </div>
            <div className="demo-chips-row">
              {QUICK_REASONS.map((chip) => {
                const active = recipient.reason === chip.value;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    className={`demo-chip-btn ${active ? 'active' : ''}`}
                    onClick={() => setRecipient((prev) => ({ ...prev, reason: chip.value }))}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="demo-chips-row" aria-label="Need or want toggle">
            {(['need', 'unsure', 'want'] as NeedType[]).map((opt) => (
              <button
                key={opt}
                type="button"
                className={`demo-chip-btn ${recipient.need === opt ? 'active' : ''}`}
                onClick={() => setRecipient((prev) => ({ ...prev, need: opt }))}
              >
                {opt === 'need' ? 'Need' : opt === 'want' ? 'Want' : 'Unsure'}
              </button>
            ))}
          </div>

          <div className="mom-sheet-reasons">
            {currentAssessment.reasons.slice(0, 4).map((r) => (
              <div key={r.id} className="mom-sheet-reason-row">
                <span>{r.title}</span>
                <strong className={`reason-impact ${r.kind}`}>
                  {r.impact > 0 ? `+${r.impact}` : r.impact}
                </strong>
              </div>
            ))}
          </div>

          <div className="mom-sheet-actions">
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={handlePauseAndSkip}
            >
              Pause &amp; skip (keep {formatINR(currentAssessment.amount)})
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%' }}
              onClick={handleSimulatePay}
            >
              Simulate Demo Pay anyway
            </button>
            <button
              type="button"
              className="btn-link"
              style={{ justifySelf: 'center' }}
              onClick={() => setScreen('amount')}
            >
              ← Edit amount
            </button>
          </div>

          <div style={{ fontSize: '10px', color: 'var(--muted)', textAlign: 'center' }}>
            Advisory only · Never blocks real payments · No UPI PIN collected
          </div>
        </div>
      )}

      {/* SIMULATED RECEIPT */}
      {screen === 'receipt' && currentAssessment && (
        <div className="gpay-scroll gpay-pad demo-outcome">
          <div className="outcome-circle success" aria-hidden="true">
            ✓
          </div>
          <h2>Demo payment simulated</h2>
          <div className="outcome-amount">{formatINR(currentAssessment.amount)}</div>
          <p className="outcome-sub">
            Simulated transfer to <strong>{currentAssessment.merchant}</strong>. No real money
            left any account. Saved locally to your Mom AI history.
          </p>
          <div className="outcome-meta">
            <VerdictBadge verdict={currentAssessment.verdict} score={currentAssessment.score} />
            <span>Ref: {receiptRef}</span>
          </div>
          <div className="mom-sheet-actions" style={{ width: '100%' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => setScreen('home')}
            >
              Done
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%' }}
              onClick={() => onNavigate('history')}
            >
              View in History
            </button>
          </div>
        </div>
      )}

      {/* PAUSE & SAVED CELEBRATION */}
      {screen === 'paused' && (
        <div className="gpay-scroll gpay-pad demo-outcome">
          <div className="outcome-circle saved" aria-hidden="true">
            <SparkIcon size={28} />
          </div>
          <h2>Nice pause, beta!</h2>
          <div className="outcome-amount">{formatINR(Number(recipient.amount) || 0)} kept</div>
          <p className="outcome-sub">
            You skipped this simulated spend at <strong>{recipient.name}</strong>. Nothing was
            charged — closer to <em>{settings.goalName}</em>.
          </p>
          <div className="mom-sheet-actions" style={{ width: '100%' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => setScreen('home')}
            >
              Done
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%' }}
              onClick={() => setScreen('profile')}
            >
              Check saved rewards
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
