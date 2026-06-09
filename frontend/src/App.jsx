import React, { useState, useEffect, useRef } from 'react';
import { 
  AlertTriangle, CheckCircle, MapPin, User, Shield, 
  LogOut, PlusCircle, Image as ImageIcon, BarChart2, 
  Map, Phone, Key, HelpCircle, Activity, Loader
} from 'lucide-react';
import Chart from 'chart.js/auto';

// --- CONFIGURATION ---
const API_BASE = 'http://localhost:5000/api';
const MEDIA_BASE = 'http://localhost:5000';

// ==========================================
// CUSTOM CHART COMPONENT (DIRECT CANVAS WRAPPER)
// ==========================================
function CustomChart({ type, data, options }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.destroy();
    }

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      chartRef.current = new Chart(ctx, {
        type,
        data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          ...options
        }
      });
    }

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, [data, type, options]);

  return (
    <div style={{ position: 'relative', height: '220px', width: '100%' }}>
      <canvas ref={canvasRef} />
    </div>
  );
}

// ==========================================
// MAIN APP COMPONENT
// ==========================================
export default function App() {
  const [view, setView] = useState('home'); // home, citizen_login, citizen_dashboard, mnc_login, mnc_dashboard, corporator_login, corporator_dashboard
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [role, setRole] = useState(localStorage.getItem('role') || '');
  const [userName, setUserName] = useState(localStorage.getItem('userName') || '');
  const [userArea, setUserArea] = useState(localStorage.getItem('userArea') || '');
  const [userPhone, setUserPhone] = useState(localStorage.getItem('userPhone') || '');

  useEffect(() => {
    // Session restore logic
    if (token && role) {
      if (role === 'citizen') setView('citizen_dashboard');
      else if (role === 'mnc') setView('mnc_dashboard');
      else if (role === 'corporator') setView('corporator_dashboard');
    }
  }, [token, role]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('userName');
    localStorage.removeItem('userArea');
    localStorage.removeItem('userPhone');
    setToken('');
    setRole('');
    setUserName('');
    setUserArea('');
    setUserPhone('');
    setView('home');
  };

  const handleLoginSuccess = (data) => {
    localStorage.setItem('token', data.token);
    localStorage.setItem('role', data.role);
    setToken(data.token);
    setRole(data.role);

    if (data.role === 'citizen') {
      localStorage.setItem('userPhone', data.phone);
      setUserPhone(data.phone);
      setView('citizen_dashboard');
    } else if (data.role === 'mnc') {
      localStorage.setItem('userName', data.username);
      setUserName(data.username);
      setView('mnc_dashboard');
    } else if (data.role === 'corporator') {
      localStorage.setItem('userName', data.username);
      localStorage.setItem('userArea', data.area);
      setUserName(data.username);
      setUserArea(data.area);
      setView('corporator_dashboard');
    }
  };

  return (
    <div className="app-container">
      {/* HEADER NAVBAR */}
      <header className="app-header">
        <div className="logo-container" onClick={() => handleLogout()}>
          <AlertTriangle className="text-cyan-400" size={28} color="#64dfdf" />
          <span className="logo-text">UrbanFlow</span>
        </div>
        <div className="nav-actions">
          {token && (
            <>
              <span style={{ fontSize: '0.9rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <User size={16} /> 
                {role === 'citizen' ? userPhone : `${userName} (${role.toUpperCase()})`}
              </span>
              <button className="btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }} onClick={handleLogout}>
                <LogOut size={14} /> Log out
              </button>
            </>
          )}
        </div>
      </header>

      {/* CORE PAGES RENDER */}
      <main style={{ flex: 1, padding: '2rem 1.5rem', maxWidth: '1200px', width: '100%', margin: '0 auto' }}>
        {view === 'home' && <HomeView setView={setView} />}
        {view === 'citizen_login' && <CitizenLogin onLogin={handleLoginSuccess} setView={setView} />}
        {view === 'citizen_dashboard' && <CitizenDashboard token={token} />}
        {view === 'mnc_login' && <MncLogin onLogin={handleLoginSuccess} setView={setView} />}
        {view === 'mnc_dashboard' && <MncDashboard token={token} />}
        {view === 'corporator_login' && <CorporatorLogin onLogin={handleLoginSuccess} setView={setView} />}
        {view === 'corporator_dashboard' && <CorporatorDashboard token={token} area={userArea} />}
      </main>

      {/* FOOTER */}
      <footer className="app-footer">
        <p>&copy; 2026 UrbanFlow Pothole Detection & Alert Notification. Built for smarter city maintenance.</p>
      </footer>
    </div>
  );
}

// ==========================================
// 1. HOME LANDING VIEW
// ==========================================
function HomeView({ setView }) {
  return (
    <div className="animate-fade-in" style={{ textAlign: 'center', padding: '2rem 0' }}>
      <h1 style={{ fontSize: '3rem', fontWeight: 800, marginBottom: '1rem', color: '#f8fafc', lineHeight: 1.2 }}>
        Smart Pothole Detection <br />
        <span style={{ background: 'linear-gradient(to right, #64dfdf, #5e60ce)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          & Ward Alert Notification
        </span>
      </h1>
      <p style={{ color: '#94a3b8', fontSize: '1.15rem', maxWidth: '700px', margin: '0 auto 3rem auto' }}>
        UrbanFlow empowers citizens to instantly report road damage using mobile GPS and camera detection, triggering automatic ward office notifications for immediate local repairs.
      </p>

      {/* Action Roles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem', maxWidth: '1000px', margin: '0 auto 3rem auto' }}>
        
        {/* Citizen Panel */}
        <div className="glass-panel" style={{ padding: '2.5rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', cursor: 'pointer', transition: 'all 0.3s' }} onClick={() => setView('citizen_login')}>
          <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(100, 223, 223, 0.1)', display: 'flex', alignItems: 'center', justifycontent: 'center' }}>
            <User size={30} color="#64dfdf" />
          </div>
          <h3 style={{ fontSize: '1.35rem', fontWeight: 700 }}>Citizen Portal</h3>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.5 }}>
            Report a pothole instantly with photos, live GPS tracking, and check resolving updates.
          </p>
          <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>Enter Portal</button>
        </div>

        {/* MNC Panel */}
        <div className="glass-panel" style={{ padding: '2.5rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', cursor: 'pointer', transition: 'all 0.3s' }} onClick={() => setView('mnc_login')}>
          <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(94, 96, 206, 0.1)', display: 'flex', alignItems: 'center', justifycontent: 'center' }}>
            <Shield size={30} color="#5e60ce" />
          </div>
          <h3 style={{ fontSize: '1.35rem', fontWeight: 700 }}>MNC Dashboard</h3>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.5 }}>
            Municipal Corporation overview of city-wide reports, data analytics, and verification stats.
          </p>
          <button className="btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>Officer Log In</button>
        </div>

        {/* Corporator Panel */}
        <div className="glass-panel" style={{ padding: '2.5rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', cursor: 'pointer', transition: 'all 0.3s' }} onClick={() => setView('corporator_login')}>
          <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(56, 189, 248, 0.1)', display: 'flex', alignItems: 'center', justifycontent: 'center' }}>
            <Map size={30} color="#38bdf8" />
          </div>
          <h3 style={{ fontSize: '1.35rem', fontWeight: 700 }}>Corporator Panel</h3>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.5 }}>
            Local ward officer view to review reports, track pending issues, and monitor resolutions in your area.
          </p>
          <button className="btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>Ward Officer Log In</button>
        </div>

      </div>

      {/* FAQ Grid */}
      <div className="glass-panel" style={{ padding: '2.5rem', maxWidth: '800px', margin: '0 auto', textAlign: 'left' }}>
        <h4 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <HelpCircle color="#64dfdf" /> FAQ: How it Works
        </h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div>
            <h5 style={{ fontWeight: 600, fontSize: '1.05rem', color: '#f8fafc', marginBottom: '0.25rem' }}>1. How does automated AI detection work?</h5>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.5 }}>
              Once uploaded, our background FastAPI microservice runs a trained YOLOv8 model on the photo to detect potholes, measure relative sizes, draw bounding boxes, and categorize severity.
            </p>
          </div>
          <div>
            <h5 style={{ fontWeight: 600, fontSize: '1.05rem', color: '#f8fafc', marginBottom: '0.25rem' }}>2. How is my location tracked?</h5>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.5 }}>
              When submitting, the browser captures your exact GPS coordinates. The backend calls OpenStreetMap to reverse-geocode the suburb name (e.g. Kothrud, Hadapsar, Kondhwa) and maps it to the responsible ward officer immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. CITIZEN OTP LOGIN VIEW
// ==========================================
function CitizenLogin({ onLogin, setView }) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState(1); // 1: request, 2: verify
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await axios.post(`${API_BASE}/auth/request-otp`, { phone });
      setStep(2);
      setMessage(res.data.message);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_BASE}/auth/verify-otp`, { phone, otp });
      onLogin(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid OTP. Please try 1234.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel animate-fade-in" style={{ maxWidth: '420px', margin: '4rem auto', padding: '2.5rem' }}>
      <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Phone color="#64dfdf" /> Citizen Login
      </h2>
      <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '2rem' }}>
        Sign in instantly using your phone number to report road potholes.
      </p>

      {error && <div style={{ background: 'rgba(248, 113, 113, 0.1)', color: '#f87171', border: '1px solid rgba(248, 113, 113, 0.2)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.25rem', fontSize: '0.9rem' }}>{error}</div>}
      {message && <div style={{ background: 'rgba(74, 222, 128, 0.1)', color: '#4ade80', border: '1px solid rgba(74, 222, 128, 0.2)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.25rem', fontSize: '0.9rem' }}>{message}</div>}

      {step === 1 ? (
        <form onSubmit={handleRequestOtp}>
          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input type="tel" className="form-input" placeholder="e.g. 9167013874" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
          <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
            {loading ? <Loader size={16} className="animate-spin" /> : 'Send OTP Verification'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp}>
          <div className="form-group">
            <label className="form-label">Enter OTP Code (Use: 1234)</label>
            <input type="text" className="form-input" placeholder="Enter 4-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value)} required />
          </div>
          <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
            {loading ? <Loader size={16} className="animate-spin" /> : 'Verify Code & Log In'}
          </button>
          <button type="button" className="btn-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: '10px' }} onClick={() => setStep(1)}>
            Back to Phone
          </button>
        </form>
      )}
      
      <button className="btn-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: '2rem' }} onClick={() => setView('home')}>
        Cancel & Home
      </button>
    </div>
  );
}

// ==========================================
// 3. CITIZEN DASHBOARD VIEW
// ==========================================
function CitizenDashboard({ token }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState(localStorage.getItem('userPhone') || '');
  const [locationText, setLocationText] = useState('');
  const [landmark, setLandmark] = useState('');
  const [severity, setSeverity] = useState('Low');
  const [imageFile, setImageFile] = useState(null);
  
  // Geolocation states
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState('');
  
  const [submitLoading, setSubmitLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  
  // Autocapture location on mount
  useEffect(() => {
    captureLocation();
  }, []);

  const captureLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }
    setGeoLoading(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude);
        setLongitude(position.coords.longitude);
        setGeoLoading(false);
      },
      (err) => {
        console.error('GPS fetch failed:', err);
        setGeoError('GPS failed. Please allow location access or type location manually.');
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleFileChange = (e) => {
    setImageFile(e.target.files[0]);
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!imageFile) {
      setErrorMsg('Please select a pothole photograph to upload.');
      return;
    }

    setSubmitLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    const formData = new FormData();
    formData.append('image', imageFile);
    formData.append('name', name);
    formData.append('phone', phone);
    formData.append('location', locationText);
    formData.append('landmark', landmark);
    formData.append('severity', severity);
    if (latitude) formData.append('latitude', latitude);
    if (longitude) formData.append('longitude', longitude);

    try {
      await axios.post(`${API_BASE}/reports`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSuccessMsg('✅ Report submitted successfully! AI analysis is running in the background.');
      setName('');
      setLocationText('');
      setLandmark('');
      setImageFile(null);
      // Reset file input element
      const fileInput = document.getElementById('image-upload');
      if (fileInput) fileInput.value = '';
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to submit report. Please try again.');
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem' }}>
        
        {/* Left Side: Submit Form */}
        <div className="glass-panel" style={{ padding: '2.5rem' }}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <PlusCircle color="#64dfdf" /> Report a New Pothole
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '2rem' }}>
            Submit pothole images and landmarks. The system runs an automated AI detection scan.
          </p>

          {successMsg && <div style={{ background: 'rgba(74, 222, 128, 0.1)', color: '#4ade80', border: '1px solid rgba(74, 222, 128, 0.2)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.5rem' }}>{successMsg}</div>}
          {errorMsg && <div style={{ background: 'rgba(248, 113, 113, 0.1)', color: '#f87171', border: '1px solid rgba(248, 113, 113, 0.2)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.5rem' }}>{errorMsg}</div>}

          <form onSubmit={handleSubmitReport}>
            <div className="form-group">
              <label className="form-label">Your Name</label>
              <input type="text" className="form-input" placeholder="e.g. John Doe" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <div className="form-group">
              <label className="form-label">Contact Phone</label>
              <input type="text" className="form-input" value={phone} disabled />
            </div>

            <div className="form-group">
              <label className="form-label">Location / Landmark Description</label>
              <input type="text" className="form-input" placeholder="e.g. Opp. Vit College Main Gate" value={locationText} onChange={(e) => setLocationText(e.target.value)} required />
            </div>

            <div className="form-group">
              <label className="form-label">Nearby Ward Landmark (Optional)</label>
              <input type="text" className="form-input" placeholder="e.g. Near HDFC ATM" value={landmark} onChange={(e) => setLandmark(e.target.value)} />
            </div>

            <div className="form-group">
              <label className="form-label">Approximate Severity</label>
              <select className="form-input" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                <option value="Low">Low (Minor bump)</option>
                <option value="Medium">Medium (Medium depth/width)</option>
                <option value="High">High (Deep crater/High hazard)</option>
              </select>
            </div>

            {/* GPS Capture Segment */}
            <div style={{ background: 'rgba(15, 23, 42, 0.4)', border: '1px solid var(--panel-border)', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <MapPin color={latitude ? "#4ade80" : "#94a3b8"} size={16} /> GPS Geolocation
                </span>
                <button type="button" className="btn-secondary" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} onClick={captureLocation} disabled={geoLoading}>
                  {geoLoading ? 'Fetching...' : 'Recapture'}
                </button>
              </div>

              {latitude && longitude ? (
                <p style={{ fontSize: '0.8rem', color: '#4ade80' }}>
                  Captured: {latitude.toFixed(6)}, {longitude.toFixed(6)}
                </p>
              ) : (
                <p style={{ fontSize: '0.8rem', color: '#facc15' }}>
                  {geoLoading ? 'Tracking your browser GPS...' : geoError || 'No GPS captured.'}
                </p>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Upload Pothole Image</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <ImageIcon size={22} color="#94a3b8" />
                <input id="image-upload" type="file" accept="image/*" className="form-input" onChange={handleFileChange} required />
              </div>
            </div>

            <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }} disabled={submitLoading}>
              {submitLoading ? <Loader size={18} className="animate-spin" /> : 'Submit Pothole Report'}
            </button>
          </form>
        </div>

        {/* Right Side: Fixed Gallery Mock */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle color="#4ade80" /> Resolved Potholes Gallery
            </h3>
            <p style={{ color: '#94a3b8', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              Recent public submissions that have been reviewed and successfully repaired by our MNC crews.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--panel-border)' }}>
                <img src="https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=250&q=80" alt="Fixed 1" style={{ width: '100%', height: '100px', objectFit: 'cover' }} />
                <div style={{ padding: '6px', background: '#1e293b', fontSize: '0.75rem', textAlign: 'center' }}>
                  <span className="badge badge-resolved">Fixed</span> Kothrud
                </div>
              </div>
              <div style={{ borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--panel-border)' }}>
                <img src="https://images.unsplash.com/photo-1584467541268-b040f83be3fd?auto=format&fit=crop&w=250&q=80" alt="Fixed 2" style={{ width: '100%', height: '100px', objectFit: 'cover' }} />
                <div style={{ padding: '6px', background: '#1e293b', fontSize: '0.75rem', textAlign: 'center' }}>
                  <span className="badge badge-resolved">Fixed</span> Hadapsar
                </div>
              </div>
            </div>
          </div>

          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h4 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem' }}>Why enable browser GPS location?</h4>
            <ul style={{ color: '#94a3b8', fontSize: '0.85rem', paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <li>Pins the exact coordinates on maps for road repair crews.</li>
              <li>Instantly maps report ward locality to alert responsible officers.</li>
              <li>Allows verification of duplicate reports within same GPS grid.</li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
}

// ==========================================
// 4. MNC LOGIN VIEW
// ==========================================
function MncLogin({ onLogin, setView }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_BASE}/auth/login`, { username, password });
      if (res.data.role !== 'mnc') {
        setError('Unauthorized role. Use MNC login panel.');
        return;
      }
      onLogin(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid credentials. Try: mnc / mnc@123');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel animate-fade-in" style={{ maxWidth: '420px', margin: '4rem auto', padding: '2.5rem' }}>
      <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Shield color="#5e60ce" /> MNC Officer Login
      </h2>
      <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '2rem' }}>
        Log in to review city stats and verify pothole reports.
      </p>

      {error && <div style={{ background: 'rgba(248, 113, 113, 0.1)', color: '#f87171', border: '1px solid rgba(248, 113, 113, 0.2)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.25rem', fontSize: '0.9rem' }}>{error}</div>}

      <form onSubmit={handleLogin}>
        <div className="form-group">
          <label className="form-label">Username</label>
          <input type="text" className="form-input" placeholder="e.g. mnc" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </div>
        <div className="form-group">
          <label className="form-label">Password</label>
          <input type="password" className="form-input" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }} disabled={loading}>
          {loading ? <Loader size={16} className="animate-spin" /> : 'Log In to Dashboard'}
        </button>
      </form>
      
      <button className="btn-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }} onClick={() => setView('home')}>
        Cancel & Home
      </button>
    </div>
  );
}

// ==========================================
// 5. MNC DASHBOARD VIEW
// ==========================================
function MncDashboard({ token }) {
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState({ total_reports: 0, unique_users: 0, resolution_rate: '0%' });
  const [charts, setCharts] = useState({ severityData: {}, areaData: {} });
  const [loading, setLoading] = useState(true);
  const [filterSeverity, setFilterSeverity] = useState('All');
  const [filterArea, setFilterArea] = useState('All');

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/reports/mnc`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setReports(res.data.reports);
      setStats(res.data.stats);
      setCharts(res.data.charts);
    } catch (err) {
      console.error('Error fetching MNC dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (id) => {
    try {
      await axios.patch(`${API_BASE}/reports/${id}/verify`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchDashboardData();
    } catch (err) {
      console.error('Verify failed:', err);
    }
  };

  const handleResolve = async (id) => {
    try {
      await axios.patch(`${API_BASE}/reports/${id}/resolve`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchDashboardData();
    } catch (err) {
      console.error('Resolve failed:', err);
    }
  };

  // Filter reports
  const filteredReports = reports.filter(report => {
    const matchSev = filterSeverity === 'All' || report.severity === filterSeverity;
    const matchArea = filterArea === 'All' || (report.area_name && report.area_name.toLowerCase() === filterArea.toLowerCase());
    return matchSev && matchArea;
  });

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '6rem 0' }}>
        <Loader className="animate-spin" size={40} color="#64dfdf" />
      </div>
    );
  }

  // Prepping Chart Data
  const severityLabels = Object.keys(charts.severityData || {});
  const severityCounts = Object.values(charts.severityData || {});
  const hasSeverityData = severityCounts.some(c => c > 0);

  const pieData = {
    labels: severityLabels,
    datasets: [{
      data: severityCounts,
      backgroundColor: ['#f87171', '#facc15', '#38bdf8'],
      borderColor: 'rgba(30, 41, 59, 0.8)',
      borderWidth: 2
    }]
  };

  const areaLabels = Object.keys(charts.areaData || {}).map(a => a.toUpperCase());
  const areaCounts = Object.values(charts.areaData || {});
  const hasAreaData = areaCounts.some(c => c > 0);

  const barData = {
    labels: areaLabels,
    datasets: [{
      label: 'Wards',
      data: areaCounts,
      backgroundColor: '#5e60ce',
      borderColor: '#64dfdf',
      borderWidth: 1
    }]
  };

  return (
    <div className="animate-fade-in">
      <h2 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Shield color="#64dfdf" size={32} /> Municipal Corporation Console
      </h2>

      {/* Aggregate Stats Cards */}
      <div className="dashboard-grid">
        <div className="glass-panel stat-card">
          <span className="stat-title">Total Reported Potholes</span>
          <span className="stat-value">{stats.total_reports}</span>
        </div>
        <div className="glass-panel stat-card">
          <span className="stat-title">Unique Reporters</span>
          <span className="stat-value">{stats.unique_users}</span>
        </div>
        <div className="glass-panel stat-card">
          <span className="stat-title">Resolution Rate</span>
          <span className="stat-value">{stats.resolution_rate}</span>
        </div>
      </div>

      {/* Charts Block */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '2rem', marginBottom: '2.5rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1.5rem' }}>Severity Distribution</h3>
          {hasSeverityData ? (
            <CustomChart type="pie" data={pieData} options={{ plugins: { legend: { labels: { color: '#f8fafc' } } } }} />
          ) : (
            <p style={{ color: '#94a3b8', margin: 'auto' }}>No severity data yet.</p>
          )}
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1.5rem' }}>Potholes per Locality Ward</h3>
          {hasAreaData ? (
            <CustomChart 
              type="bar" 
              data={barData} 
              options={{ 
                scales: { 
                  y: { ticks: { color: '#f8fafc' }, grid: { color: 'rgba(255,255,255,0.05)' } },
                  x: { ticks: { color: '#f8fafc' } }
                },
                plugins: { legend: { display: false } }
              }} 
            />
          ) : (
            <p style={{ color: '#94a3b8', margin: 'auto' }}>No area data yet.</p>
          )}
        </div>
      </div>

      {/* Reports Filters & Scroller */}
      <div className="glass-panel" style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1.35rem', fontWeight: 700 }}>City Pothole Reports</h3>
          
          {/* Dropdown Filters */}
          <div style={{ display: 'flex', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Severity:</span>
              <select className="form-input" style={{ width: '120px', padding: '0.4rem' }} value={filterSeverity} onChange={(e) => setFilterSeverity(e.target.value)}>
                <option value="All">All</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Ward:</span>
              <select className="form-input" style={{ width: '150px', padding: '0.4rem' }} value={filterArea} onChange={(e) => setFilterArea(e.target.value)}>
                <option value="All">All</option>
                <option value="kothrud">Kothrud</option>
                <option value="hadapsar">Hadapsar</option>
                <option value="kondhwa">Kondhwa</option>
                <option value="none">Unmapped</option>
              </select>
            </div>
          </div>
        </div>

        {/* Scrolling Reports Layout */}
        {filteredReports.length > 0 ? (
          <div className="scrolling-container">
            {filteredReports.map((report) => (
              <div key={report.id} className="glass-panel report-card-item">
                <img 
                  src={report.annotated_image_url ? `${MEDIA_BASE}/media/${report.annotated_image_url}` : `${MEDIA_BASE}/media/${report.image_url}`} 
                  alt="Pothole" 
                  className="report-img" 
                  onError={(e) => {
                    e.target.src = "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=300&q=80";
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={`badge badge-${report.severity.toLowerCase()}`}>{report.severity}</span>
                  <span className={`badge badge-${report.status.replace(' ', '-').toLowerCase()}`}>{report.status}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.85rem', color: '#cbd5e1' }}>
                  <span style={{ color: '#fff', fontWeight: 600 }}>📍 {report.area_name ? report.area_name.toUpperCase() : 'General Area'}</span>
                  <p style={{ height: '38px', overflow: 'hidden', textOverflow: 'ellipsis', color: '#94a3b8' }}>
                    {report.address || report.location_text}
                  </p>
                  <span><strong>By:</strong> {report.reporter_name} ({report.reporter_phone})</span>
                  <span><strong>Date:</strong> {new Date(report.created_at).toLocaleDateString()}</span>
                  <span style={{ color: report.notified ? '#4ade80' : '#f87171' }}>
                    {report.notified ? '✓ Ward Officer Email Sent' : '✗ Ward Notification Skipped'}
                  </span>
                </div>
                
                {/* Actions */}
                <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                  {report.status === 'Pending Review' && (
                    <button className="btn-primary" style={{ flex: 1, padding: '0.4rem', fontSize: '0.8rem', justifyContent: 'center' }} onClick={() => handleVerify(report.id)}>
                      Verify
                    </button>
                  )}
                  {report.status !== 'Resolved' && (
                    <button className="btn-secondary" style={{ flex: 1, padding: '0.4rem', fontSize: '0.8rem', justifyContent: 'center', borderColor: '#4ade80', color: '#4ade80' }} onClick={() => handleResolve(report.id)}>
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: '#94a3b8', textAlign: 'center', padding: '2rem 0' }}>No reports match the filter constraints.</p>
        )}
      </div>
    </div>
  );
}

// ==========================================
// 6. CORPORATOR LOGIN VIEW
// ==========================================
function CorporatorLogin({ onLogin, setView }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(`${API_BASE}/auth/login`, { username, password });
      if (res.data.role !== 'corporator') {
        setError('Unauthorized role. Use Ward Officer login panel.');
        return;
      }
      onLogin(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid credentials. Try: hadapsar_corp / cp@123');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel animate-fade-in" style={{ maxWidth: '420px', margin: '4rem auto', padding: '2.5rem' }}>
      <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Map color="#38bdf8" /> Corporator Log In
      </h2>
      <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginBottom: '2rem' }}>
        Authorized ward officer login to inspect local constituency potholes.
      </p>

      {error && <div style={{ background: 'rgba(248, 113, 113, 0.1)', color: '#f87171', border: '1px solid rgba(248, 113, 113, 0.2)', padding: '0.75rem', borderRadius: '8px', marginBottom: '1.25rem', fontSize: '0.9rem' }}>{error}</div>}

      <form onSubmit={handleLogin}>
        <div className="form-group">
          <label className="form-label">Username</label>
          <input type="text" className="form-input" placeholder="e.g. hadapsar_corp" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </div>
        <div className="form-group">
          <label className="form-label">Password</label>
          <input type="password" className="form-input" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }} disabled={loading}>
          {loading ? <Loader size={16} className="animate-spin" /> : 'Log In to Ward Panel'}
        </button>
      </form>
      
      <button className="btn-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }} onClick={() => setView('home')}>
        Cancel & Home
      </button>
    </div>
  );
}

// ==========================================
// 7. CORPORATOR DASHBOARD VIEW
// ==========================================
function CorporatorDashboard({ token, area }) {
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, resolved: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchConstituencyReports();
  }, []);

  const fetchConstituencyReports = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/reports/corporator`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setReports(res.data.reports);
      setStats(res.data.stats);
    } catch (err) {
      console.error('Error fetching corporator reports:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '6rem 0' }}>
        <Loader className="animate-spin" size={40} color="#64dfdf" />
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ fontSize: '2rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Map color="#38bdf8" size={32} /> constituency Ward Panel
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '0.95rem', marginTop: '4px' }}>
            Ward District: <strong style={{ color: '#64dfdf' }}>{area.toUpperCase()}</strong>
          </p>
        </div>
      </div>

      {/* Aggregate Stats Cards */}
      <div className="dashboard-grid" style={{ marginBottom: '2.5rem' }}>
        <div className="glass-panel stat-card" style={{ borderLeft: '4px solid #38bdf8' }}>
          <span className="stat-title">Total constituency Potholes</span>
          <span className="stat-value">{stats.total}</span>
        </div>
        <div className="glass-panel stat-card" style={{ borderLeft: '4px solid #facc15' }}>
          <span className="stat-title">Pending Local Review</span>
          <span className="stat-value">{stats.pending}</span>
        </div>
        <div className="glass-panel stat-card" style={{ borderLeft: '4px solid #4ade80' }}>
          <span className="stat-title">Constituency Resolved</span>
          <span className="stat-value">{stats.resolved}</span>
        </div>
      </div>

      {/* Local Ward Reports List */}
      <div className="glass-panel" style={{ padding: '2rem' }}>
        <h3 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '1.5rem' }}>Constituency Local Reports</h3>
        
        {reports.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
            {reports.map((report) => {
              const mapsUrl = `https://www.google.com/maps?q=${report.latitude},${report.longitude}`;
              return (
                <div key={report.id} className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <img 
                    src={report.annotated_image_url ? `${MEDIA_BASE}/media/${report.annotated_image_url}` : `${MEDIA_BASE}/media/${report.image_url}`} 
                    alt="Pothole" 
                    style={{ width: '100%', height: '180px', objectFit: 'cover', borderRadius: '8px' }}
                    onError={(e) => {
                      e.target.src = "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=300&q=80";
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className={`badge badge-${report.severity.toLowerCase()}`}>{report.severity}</span>
                    <span className={`badge badge-${report.status.replace(' ', '-').toLowerCase()}`}>{report.status}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.85rem', color: '#94a3b8' }}>
                    <p style={{ color: '#fff', fontWeight: 600, height: '36px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      📍 {report.address || report.location_text}
                    </p>
                    {report.landmark && <span><strong>Landmark:</strong> {report.landmark}</span>}
                    <span><strong>Reporter:</strong> {report.reporter_name}</span>
                    <span><strong>Date Submitted:</strong> {new Date(report.created_at).toLocaleDateString()}</span>
                  </div>
                  
                  {report.latitude && report.longitude && (
                    <a className="btn-secondary" href={mapsUrl} target="_blank" rel="noreferrer" style={{ width: '100%', justifyContent: 'center', fontSize: '0.85rem', padding: '0.4rem', border: '1px solid rgba(56, 189, 248, 0.4)', color: '#38bdf8' }}>
                      <MapPin size={14} /> View on Google Maps
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p style={{ color: '#94a3b8', textAlign: 'center', padding: '2rem' }}>No reported potholes in your constituency ward!</p>
        )}
      </div>
    </div>
  );
}
