import { useState, useEffect, useRef } from 'react'
import './App.css'

// Helper to append a unique click_id to the URL
const appendUniqueId = (baseUrl) => {
  try {
    const urlObj = new URL(baseUrl)
    // Generate high-entropy cryptographic UUID, fall back to random string + timestamp
    const clickId = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    
    urlObj.searchParams.set('click_id', clickId)
    return { url: urlObj.toString(), clickId }
  } catch (e) {
    const clickId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const separator = baseUrl.includes('?') ? '&' : '?';
    return { url: `${baseUrl}${separator}click_id=${clickId}`, clickId }
  }
}

function App() {
  // Input states
  const [url, setUrl] = useState('https://example.com')
  const [totalCount, setTotalCount] = useState(10)
  const [batchSize, setBatchSize] = useState(5)
  const [urlError, setUrlError] = useState('')
  const [useDelay, setUseDelay] = useState(false)
  const [minDelay, setMinDelay] = useState(0.1)
  const [maxDelay, setMaxDelay] = useState(0.5)

  // Session states
  const [sessionActive, setSessionActive] = useState(false)
  const [queue, setQueue] = useState([])
  const [openedCount, setOpenedCount] = useState(0)
  const [logs, setLogs] = useState([])

  // UI state
  const [activeTab, setActiveTab] = useState('console') // 'console' | 'queue' | 'help'
  const logEndRef = useRef(null)

  // Real-time URL validation
  useEffect(() => {
    if (!url.trim()) {
      setUrlError('URL cannot be empty')
      return
    }
    try {
      const parsed = new URL(url)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setUrlError('URL must start with http:// or https://')
      } else {
        setUrlError('')
      }
    } catch (e) {
      setUrlError('Please enter a valid absolute URL (e.g. https://example.com)')
    }
  }, [url])

  // Auto-scroll logs to bottom
  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logs])

  // Helper to add log messages
  const addLog = (message) => {
    const timestamp = new Date().toLocaleTimeString()
    setLogs((prev) => [...prev, `[${timestamp}] ${message}`])
  }

  // Initialize session
  const handleInitialize = (e) => {
    e.preventDefault()
    if (urlError || !url.trim()) return

    const count = Math.min(Math.max(parseInt(totalCount) || 1, 1), 100)
    const bSize = Math.min(Math.max(parseInt(batchSize) || 1, 1), 50)

    // Generate queue items with a unique click_id query parameter appended to the URL
    const initialQueue = Array.from({ length: count }, (_, i) => {
      const { url: uniqueUrl, clickId } = appendUniqueId(url.trim());
      return {
        id: i + 1,
        url: uniqueUrl,
        clickId,
        status: 'pending',
      };
    })

    setQueue(initialQueue)
    setOpenedCount(0)
    setSessionActive(true)
    setLogs([]) // Clear old logs

    addLog(`Initialized queue for ${count} links. Base URL: ${url.trim()}`)
    if (useDelay) {
      addLog(`Smart Delay enabled: Random delay between ${minDelay.toFixed(1)}s and ${maxDelay.toFixed(1)}s will be used.`)
    }
    addLog(`Batch size set to ${bSize}. Press "Open Next Batch" to begin.`)
  }

  // Execute next batch asynchronously to support optional randomized delays
  const handleOpenNextBatch = async () => {
    if (!sessionActive || openedCount >= queue.length) return

    const pendingItems = queue.filter(item => item.status === 'pending')
    const batchToOpen = pendingItems.slice(0, batchSize)
    
    if (batchToOpen.length === 0) return

    addLog(`Attempting to launch batch of ${batchToOpen.length} tabs...`)

    if (useDelay) {
      let localOpened = 0;
      for (let i = 0; i < batchToOpen.length; i++) {
        const item = batchToOpen[i];
        
        // Apply randomized delay between minDelay and maxDelay (except for the first tab)
        if (i > 0) {
          const randomTime = Math.random() * (maxDelay - minDelay) + minDelay;
          addLog(`Sleeping for ${randomTime.toFixed(2)} seconds to mimic human activity...`);
          await new Promise(resolve => setTimeout(resolve, randomTime * 1000));
        }

        try {
          addLog(`Launching unique click #${item.id} (click_id: ${item.clickId.substring(0, 12)}...)`);
          const newWindow = window.open(item.url, '_blank');
          if (newWindow) {
            localOpened++;
            setQueue((prevQueue) => {
              const updated = [...prevQueue];
              const idx = updated.findIndex(q => q.id === item.id);
              if (idx !== -1) updated[idx].status = 'opened';
              return updated;
            });
            setOpenedCount((prev) => {
              const nextOpened = prev + 1;
              if (nextOpened === queue.length) {
                addLog(`🎉 Completed! All ${queue.length} links have been triggered.`);
              }
              return nextOpened;
            });
          } else {
            addLog(`⚠ Warning: Browser blocked opening tab #${item.id}. Check popup settings.`);
          }
        } catch (err) {
          addLog(`❌ Error opening tab #${item.id}: ${err.message}`);
        }
      }
      addLog(`Batch launch complete. Successfully opened ${localOpened} tab(s) in this batch.`);
    } else {
      // Instant concurrent launch (original behavior but with unique click_id parameters)
      const updatedQueue = [...queue]
      let localOpened = 0;
      
      batchToOpen.forEach((item) => {
        try {
          addLog(`Launching unique click #${item.id} (click_id: ${item.clickId.substring(0, 12)}...)`);
          const newWindow = window.open(item.url, '_blank')
          if (newWindow) {
            localOpened++;
            const index = updatedQueue.findIndex(q => q.id === item.id)
            if (index !== -1) {
              updatedQueue[index].status = 'opened'
            }
          } else {
            addLog(`⚠ Warning: Browser blocked opening tab #${item.id}. Check popup settings.`)
          }
        } catch (err) {
          addLog(`❌ Error opening tab #${item.id}: ${err.message}`)
        }
      })

      setQueue(updatedQueue)
      
      const newOpenedCount = updatedQueue.filter(item => item.status === 'opened').length
      setOpenedCount(newOpenedCount)
      addLog(`Successfully opened ${localOpened} new tab(s). Progress: ${newOpenedCount}/${queue.length}`)

      if (newOpenedCount === queue.length) {
        addLog(`🎉 Completed! All ${queue.length} links have been triggered.`)
      }
    }
  }

  // Reset the current session
  const handleReset = () => {
    setSessionActive(false)
    setQueue([])
    setOpenedCount(0)
    addLog('Session reset. Ready for new configuration.')
  }

  const progressPercent = queue.length > 0 ? Math.round((openedCount / queue.length) * 100) : 0
  const isComplete = queue.length > 0 && openedCount === queue.length
  const nextBatchCount = queue.length > 0 ? Math.min(queue.filter(item => item.status === 'pending').length, batchSize) : 0

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-x-hidden p-4 md:p-8 selection:bg-blue-600 selection:text-white">
      {/* Dynamic Background Accents */}
      <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full bg-blue-500/10 blur-[120px] pointer-events-none animate-pulse-slow"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-purple-500/10 blur-[120px] pointer-events-none animate-pulse-slow"></div>

      {/* Header */}
      <header className="w-full max-w-6xl mx-auto flex items-center justify-between py-4 border-b border-gray-800/80 mb-8">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-600/20 border border-blue-500/35 rounded-xl shadow-lg shadow-blue-500/10">
            <svg className="w-6 h-6 text-blue-400 animate-float" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              Link Multiplier <span className="text-xs bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider">v1.0</span>
            </h1>
            <p className="text-xs text-gray-400">Mitigate browser popup restrictions with batched launching</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-900/50 border border-gray-800 px-3 py-1.5 rounded-lg">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
          <span>System Status: Active</span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="w-full max-w-6xl mx-auto flex-grow grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-8">
        
        {/* Left Side: Configuration Card */}
        <section className="lg:col-span-5 w-full flex flex-col gap-6">
          <div className="glass-panel glass-panel-glow p-6 md:p-8 rounded-3xl relative overflow-hidden transition-all duration-300">
            <h2 className="text-lg md:text-xl font-bold text-white mb-6 flex items-center gap-2">
              <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
              Multiplier Setup
            </h2>

            <form onSubmit={handleInitialize} className="flex flex-col gap-5">
              
              {/* URL Input */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex justify-between items-center">
                  <span>Target URL</span>
                  {url && !urlError && (
                    <span className="text-emerald-400 flex items-center gap-1 normal-case text-[10px]">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                      </svg>
                      Valid Absolute URL
                    </span>
                  )}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-500">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    disabled={sessionActive}
                    placeholder="https://example.com"
                    className={`w-full pl-10 pr-4 py-3 rounded-xl bg-gray-900/60 border ${
                      urlError ? 'border-red-500/50 focus:border-red-500 focus:ring-1 focus:ring-red-500' : 'border-gray-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500'
                    } text-white placeholder-gray-600 focus:outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed`}
                  />
                </div>
                {urlError && <span className="text-xs text-red-400 mt-1">{urlError}</span>}
              </div>

              {/* Multiplier Count (Total Count) */}
              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center text-xs font-semibold uppercase tracking-wider text-gray-400">
                  <span>Multiplier Count (Total tabs)</span>
                  <span className="text-blue-400 font-mono text-sm">{totalCount}</span>
                </div>
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={totalCount}
                    onChange={(e) => setTotalCount(parseInt(e.target.value) || 1)}
                    disabled={sessionActive}
                    className="w-full h-1.5 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={totalCount}
                    onChange={(e) => setTotalCount(Math.min(Math.max(parseInt(e.target.value) || 1, 1), 100))}
                    disabled={sessionActive}
                    className="w-20 px-2.5 py-1.5 rounded-lg bg-gray-900/80 border border-gray-800 text-center text-white focus:outline-none focus:border-blue-500 text-sm font-mono disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Batch Size Select */}
              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center text-xs font-semibold uppercase tracking-wider text-gray-400">
                  <span>Batch Launch Size</span>
                  <span className="text-purple-400 font-mono text-sm">{batchSize} per click</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[5, 10, 20, 50].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setBatchSize(size)}
                      disabled={sessionActive}
                      className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                        batchSize === size
                          ? 'bg-purple-600/25 border-purple-500/80 text-purple-300 shadow-md shadow-purple-500/5'
                          : 'bg-gray-900/50 border-gray-800 text-gray-400 hover:bg-gray-800/40 hover:text-white'
                      } disabled:opacity-40 disabled:cursor-not-allowed`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              {/* Delay Configuration */}
              <div className="flex flex-col gap-3 p-4 rounded-2xl bg-gray-900/40 border border-gray-800/80">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                    <svg className="w-4 h-4 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Enable Smart Delay
                  </label>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useDelay}
                      onChange={(e) => setUseDelay(e.target.checked)}
                      disabled={sessionActive}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-gray-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-gray-300 after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600 peer-disabled:opacity-40 peer-disabled:cursor-not-allowed"></div>
                  </label>
                </div>

                {useDelay && (
                  <div className="flex flex-col gap-3 mt-1 transition-all duration-300">
                    <div className="text-[10px] text-amber-400/90 leading-relaxed bg-amber-500/5 border border-amber-500/10 p-2.5 rounded-xl">
                      <strong>Note:</strong> Delayed tab opening escapes browser user-gesture checks. You <strong>must</strong> set your browser to "Always allow popups" for this site, or only the first tab will open.
                    </div>

                    {/* Min Delay */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[11px] text-gray-400 font-mono">
                        <span>Min Delay</span>
                        <span>{minDelay.toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="2.0"
                        step="0.1"
                        value={minDelay}
                        onChange={(e) => setMinDelay(Math.min(parseFloat(e.target.value) || 0.1, maxDelay))}
                        disabled={sessionActive}
                        className="w-full h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-purple-500 disabled:opacity-50"
                      />
                    </div>

                    {/* Max Delay */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[11px] text-gray-400 font-mono">
                        <span>Max Delay</span>
                        <span>{maxDelay.toFixed(1)}s</span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="2.0"
                        step="0.1"
                        value={maxDelay}
                        onChange={(e) => setMaxDelay(Math.max(parseFloat(e.target.value) || 0.1, minDelay))}
                        disabled={sessionActive}
                        className="w-full h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-purple-500 disabled:opacity-50"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Form Action Button */}
              {!sessionActive ? (
                <button
                  type="submit"
                  disabled={!!urlError || !url.trim()}
                  className="w-full mt-2 py-3.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-semibold rounded-xl transition-all duration-300 transform active:scale-[0.98] disabled:from-gray-800 disabled:to-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed shadow-lg shadow-blue-500/10 flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Initialize Multiplier Queue
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full mt-2 py-3.5 bg-gray-900/80 hover:bg-gray-800/60 border border-gray-800 hover:border-gray-700 text-gray-300 font-semibold rounded-xl transition-all duration-300 flex items-center justify-center gap-2"
                >
                  <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 8H18.5" />
                  </svg>
                  Reset Settings
                </button>
              )}
            </form>
          </div>

          {/* Quick Notice Info */}
          <div className="p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10 flex gap-3 text-xs leading-relaxed text-blue-300/80">
            <svg className="w-5 h-5 text-blue-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p>
              <strong>Popup Mitigation:</strong> Modern web browsers restrict launching multiple tabs programmatically to prevent spam. This application groups links into smaller batches launched via manual clicks, keeping you in full control and keeping your browser responsive.
            </p>
          </div>
        </section>

        {/* Right Side: Operations Control Panel */}
        <section className="lg:col-span-7 w-full flex flex-col gap-6">
          <div className="glass-panel p-6 md:p-8 rounded-3xl flex flex-col gap-6">
            
            {/* Status Panel Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-800/60">
              <div className="flex items-center gap-2">
                <span className={`w-3 h-3 rounded-full ${sessionActive ? (isComplete ? 'bg-emerald-500' : 'bg-blue-500 animate-pulse') : 'bg-gray-700'}`}></span>
                <div>
                  <h2 className="text-lg font-bold text-white">Operations Controller</h2>
                  <p className="text-xs text-gray-500">
                    {sessionActive ? (isComplete ? 'All processes complete' : 'Queue active, pending launch') : 'Initialize a session to activate controls'}
                  </p>
                </div>
              </div>
              
              {/* Tabs */}
              <div className="flex bg-gray-950 p-1 rounded-xl border border-gray-800 self-start md:self-auto">
                <button
                  onClick={() => setActiveTab('console')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    activeTab === 'console' ? 'bg-gray-800 text-white shadow' : 'text-gray-500 hover:text-gray-300'
                  }`}
                >
                  Activity Log
                </button>
                <button
                  onClick={() => setActiveTab('queue')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    activeTab === 'queue' ? 'bg-gray-800 text-white shadow' : 'text-gray-500 hover:text-gray-300'
                  }`}
                >
                  Batch Queue ({queue.length})
                </button>
                <button
                  onClick={() => setActiveTab('help')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    activeTab === 'help' ? 'bg-gray-800 text-white shadow' : 'text-gray-500 hover:text-gray-300'
                  }`}
                >
                  Popup Help
                </button>
              </div>
            </div>

            {sessionActive ? (
              <div className="flex flex-col gap-6">
                
                {/* Stats Bar */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-gray-900/50 border border-gray-800 p-4 rounded-2xl flex flex-col gap-1">
                    <span className="text-xs text-gray-500 font-medium">TOTAL LINKS</span>
                    <span className="text-lg md:text-xl font-bold font-mono text-white">{queue.length}</span>
                  </div>
                  <div className="bg-gray-900/50 border border-emerald-500/10 p-4 rounded-2xl flex flex-col gap-1">
                    <span className="text-xs text-emerald-500/80 font-medium">LAUNCHED</span>
                    <span className="text-lg md:text-xl font-bold font-mono text-emerald-400">{openedCount}</span>
                  </div>
                  <div className="bg-gray-900/50 border border-gray-800 p-4 rounded-2xl flex flex-col gap-1">
                    <span className="text-xs text-gray-500 font-medium">REMAINING</span>
                    <span className="text-lg md:text-xl font-bold font-mono text-gray-300">{queue.length - openedCount}</span>
                  </div>
                </div>

                {/* Progress Visualizer */}
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between items-center text-xs text-gray-400 font-medium">
                    <span>Overall Progress</span>
                    <span>{progressPercent}% Complete</span>
                  </div>
                  <div className="w-full h-4 bg-gray-950 rounded-full overflow-hidden border border-gray-800/80 p-0.5">
                    <div
                      style={{ width: `${progressPercent}%` }}
                      className={`h-full rounded-full transition-all duration-500 ease-out ${
                        isComplete
                          ? 'bg-gradient-to-r from-emerald-600 to-emerald-400 shadow-md shadow-emerald-500/25'
                          : 'bg-gradient-to-r from-blue-600 to-purple-600 shadow-md shadow-blue-500/25'
                      }`}
                    ></div>
                  </div>
                </div>

                {/* Batch Launcher Button Section */}
                <div className="p-5 rounded-2xl bg-gray-900/40 border border-gray-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-center sm:text-left">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Next Action</p>
                    <p className="text-sm font-bold text-white mt-0.5">
                      {isComplete 
                        ? 'All links launched successfully' 
                        : `Launch batch of ${nextBatchCount} tab(s)`}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {isComplete 
                        ? 'Nothing left in queue' 
                        : `Opening items #${openedCount + 1} to #${openedCount + nextBatchCount}`}
                    </p>
                  </div>
                  <button
                    onClick={handleOpenNextBatch}
                    disabled={isComplete}
                    className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 disabled:from-gray-800 disabled:to-gray-800 disabled:text-gray-600 text-white font-bold rounded-xl transition-all duration-300 transform active:scale-95 disabled:scale-100 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed shadow-lg shadow-blue-500/15"
                  >
                    {!isComplete && (
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white"></span>
                      </span>
                    )}
                    <span>{isComplete ? 'Done' : 'Open Next Batch'}</span>
                  </button>
                </div>

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                <div className="p-4 bg-gray-900/80 border border-gray-800 rounded-full text-gray-600 mb-4 animate-pulse">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-md font-bold text-gray-300">Awaiting Queue Initialization</h3>
                <p className="text-xs text-gray-500 max-w-sm mt-1">
                  Enter a target URL and multiplier count on the left, then click initialize to activate execution actions.
                </p>
              </div>
            )}

            {/* Tab Panels */}
            <div className="bg-gray-950/80 rounded-2xl border border-gray-800/80 overflow-hidden h-72 flex flex-col">
              
              {/* Activity Log Panel */}
              {activeTab === 'console' && (
                <div className="p-4 flex-grow overflow-y-auto font-mono text-[11px] text-gray-400 flex flex-col gap-1.5 select-text">
                  <div className="text-blue-400 font-semibold mb-1 border-b border-gray-900 pb-1 flex items-center justify-between shrink-0">
                    <span>CONSOLE SESSION LOGS</span>
                    <button 
                      onClick={() => setLogs([])}
                      className="text-[10px] text-gray-500 hover:text-gray-300 hover:underline px-1 py-0.5"
                    >
                      Clear Log
                    </button>
                  </div>
                  {logs.length === 0 ? (
                    <div className="text-gray-600 italic py-4 text-center">Logs will appear here once operation begins.</div>
                  ) : (
                    logs.map((log, idx) => (
                      <div key={idx} className="leading-5 border-l-2 border-gray-800 pl-2">
                        {log}
                      </div>
                    ))
                  )}
                  <div ref={logEndRef} />
                </div>
              )}

              {/* Queue List Panel */}
              {activeTab === 'queue' && (
                <div className="p-4 flex-grow overflow-y-auto flex flex-col gap-2">
                  <div className="text-purple-400 font-semibold text-xs mb-1 border-b border-gray-900 pb-1 flex items-center justify-between shrink-0 font-mono">
                    <span>TARGET QUEUE LIST</span>
                    <span>{openedCount} / {queue.length} Opened</span>
                  </div>
                  {queue.length === 0 ? (
                    <div className="text-gray-600 italic py-4 text-center text-xs">No active queue list. Initialize a session to inspect.</div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 py-1">
                      {queue.map((item) => (
                        <div
                          key={item.id}
                          title="Click to copy unique URL"
                          onClick={() => {
                            try {
                              navigator.clipboard.writeText(item.url);
                              addLog(`Copied unique URL for #${item.id} to clipboard.`);
                            } catch (err) {
                              addLog(`Failed to copy URL: ${err.message}`);
                            }
                          }}
                          className={`px-3 py-2 rounded-xl border flex flex-col gap-1.5 text-xs font-mono transition-all cursor-pointer hover:border-gray-750 select-none ${
                            item.status === 'opened'
                              ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400/90'
                              : 'bg-gray-900/40 border-gray-800 text-gray-400 hover:bg-gray-800/20'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="font-semibold">#{item.id}</span>
                            <span className="text-[10px] uppercase font-bold">
                              {item.status === 'opened' ? 'Opened' : 'Pending'}
                            </span>
                          </div>
                          <div className="text-[9px] text-gray-500 truncate w-full border-t border-gray-900/60 pt-1">
                            id: {item.clickId ? `${item.clickId.substring(0, 12)}...` : 'n/a'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Troubleshooting Instructions Panel */}
              {activeTab === 'help' && (
                <div className="p-4 flex-grow overflow-y-auto text-xs text-gray-400 flex flex-col gap-4">
                  <div className="text-amber-400 font-semibold border-b border-gray-900 pb-1 shrink-0 flex items-center gap-1">
                    <svg className="w-4 h-4 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <span>HOW TO ALLOW POPUPS IN YOUR BROWSER</span>
                  </div>

                  <div className="flex flex-col gap-3">
                    <p className="text-gray-300">
                      If you click <strong>"Open Next Batch"</strong> and nothing opens, your browser's built-in popup blocker is active. Follow these quick steps to enable launching:
                    </p>

                    <div className="border-l-2 border-amber-500/30 pl-3 py-1 flex flex-col gap-2">
                      <p className="font-bold text-gray-200">Google Chrome / Brave / Edge:</p>
                      <ol className="list-decimal pl-4 space-y-1 text-gray-400">
                        <li>Look at the far right of the address bar. You will see a small icon with a red "x" or a popup warning badge.</li>
                        <li>Click that icon.</li>
                        <li>Select <strong>"Always allow popups and redirects from this site"</strong>.</li>
                        <li>Click <strong>Done</strong>, then click "Open Next Batch" again to resume.</li>
                      </ol>
                    </div>

                    <div className="border-l-2 border-amber-500/30 pl-3 py-1 flex flex-col gap-2">
                      <p className="font-bold text-gray-200">Firefox:</p>
                      <ol className="list-decimal pl-4 space-y-1 text-gray-400">
                        <li>A yellow notification bar will slide in at the top of the page saying <i>"Firefox prevented this site from opening a pop-up window"</i>.</li>
                        <li>Click <strong>Options / Preferences</strong> in that bar.</li>
                        <li>Click <strong>"Allow popups for this site"</strong>.</li>
                      </ol>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="w-full max-w-6xl mx-auto py-6 border-t border-gray-900 mt-8 flex flex-col md:flex-row items-center justify-between text-xs text-gray-500 gap-4">
        <p>© 2026 Link Multiplier. Built as a utility-focused browser assistant.</p>
        <div className="flex items-center gap-4">
          <span className="hover:text-gray-400 cursor-pointer">Privacy</span>
          <span className="hover:text-gray-400 cursor-pointer">Terms of Service</span>
          <span className="text-gray-700">|</span>
          <p className="text-gray-600">Ensure popup exceptions are enabled for smooth operation</p>
        </div>
      </footer>
    </div>
  )
}

export default App
