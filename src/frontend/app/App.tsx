import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { StationMap } from './components/StationMap';
import { PredictiveTimeline } from './components/PredictiveTimeline';
import { ActionPanel } from './components/ActionPanel';
import { MetricsBar } from './components/MetricsBar';
import { UrbanTriggerFeed } from './components/UrbanTriggerFeed';
import { IncidentLogger } from './components/IncidentLogger';
import { SimulatorSandbox } from './components/SimulatorSandbox';
import { ModelDriftAnalysis } from './components/ModelDriftAnalysis';
import { LoginPage } from './components/LoginPage';
import { Toaster } from './components/ui/sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { LayoutDashboard, Network, GitBranch, BarChart2, ShieldCheck, Brain, ShieldAlert, Database } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../../backend/supabase';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  // Increments every time StationMap gets fresh node-map data (every 10 s)
  const [nodeMapRefreshSignal, setNodeMapRefreshSignal] = useState(0);
  const handleNodeMapRefresh = () => setNodeMapRefreshSignal(n => n + 1);

  // Suppress Recharts duplicate key warnings globally
  useEffect(() => {
    const originalWarn = console.warn;
    const originalError = console.error;
    
    console.warn = (...args: any[]) => {
      if (typeof args[0] === 'string') {
        if (args[0].includes('Encountered two children with the same key')) return;
        if (args[0].includes('The width(0) and height(0) of chart should be greater than 0')) return;
      }
      originalWarn.apply(console, args);
    };

    console.error = (...args: any[]) => {
      if (typeof args[0] === 'string') {
        if (args[0].includes('Encountered two children with the same key')) return;
        if (args[0].includes('The width(0) and height(0) of chart should be greater than 0')) return;
      }
      originalError.apply(console, args);
    };

    return () => {
      console.warn = originalWarn;
      console.error = originalError;
    };
  }, []);

  useEffect(() => {
    // Check if already logged in via persistent session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setIsAuthenticated(true);
      }
    });
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      const checkRole = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setIsAuthenticated(false);
          return;
        }

        const { data: roleData, error } = await supabase.schema('iam').rpc('current_user_role');
        const isSuperadmin = ['Superadmin', 'Super Administrator', 'PO-ADMIN'].includes(roleData);
        const isAuthorized = roleData === 'Command Center Officer' || isSuperadmin;

        if (error || !isAuthorized) {
          console.error("Role Guard Error:", error);
          await supabase.auth.signOut();
          setIsAuthenticated(false);
        }
      };
      checkRole();

      // Touch heartbeat and verify session every 10 seconds
      const heartbeatInterval = setInterval(async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          const localToken = localStorage.getItem("active_session_token");
          if (session?.user?.email) {
            const { data: currentRole } = await supabase.schema('iam').rpc('current_user_role');
            const isSuperadmin = ['Superadmin', 'Super Administrator', 'PO-ADMIN'].includes(currentRole);
            if (localToken && !isSuperadmin) {
              const { data: isValid } = await supabase.rpc('check_active_session', {
                p_user_id: session.user.email,
                p_session_token: localToken
              });
              if (isValid === false) {
                await supabase.auth.signOut();
                localStorage.removeItem("active_session_token");
                setIsAuthenticated(false);
                return;
              }
            }
            await supabase.schema('iam').rpc('touch_user_heartbeat', { p_user_id: session.user.email });
          }
        } catch (err) {
          // Silent catch for background heartbeat
        }
      }, 10000);

      // Instant 0-second release on browser tab/window close
      const handleBeforeUnload = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user?.email) {
          await supabase.schema('iam').rpc('clear_login_session', { p_user_id: session.user.email });
        }
      };
      window.addEventListener('beforeunload', handleBeforeUnload);

      return () => {
        clearInterval(heartbeatInterval);
        window.removeEventListener('beforeunload', handleBeforeUnload);
      };
    }
  }, [isAuthenticated]);

  return (
    <>
      <Toaster />
      <AnimatePresence mode="wait">
        {!isAuthenticated ? (
          <motion.div
            key="login"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.4, ease: 'easeIn' }}
          >
            <LoginPage onLogin={() => setIsAuthenticated(true)} />
          </motion.div>
        ) : (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="h-screen min-w-[960px] flex flex-col bg-gray-50 text-gray-900 font-['Inter'] overflow-x-auto overflow-y-hidden"
          >
            {/* Header */}
            <Header onLogout={async () => {
              await supabase.schema('iam').rpc('log_audit_event', {
                p_action: 'System Logout',
                p_target: 'Command Center Dashboard',
                p_result: 'success'
              });
              await supabase.auth.signOut();
              setIsAuthenticated(false);
            }} />

            {/* Main Dashboard with Tabs */}
            <div className="flex-1 min-h-0 p-3 sm:p-4 flex flex-col overflow-y-auto slim-scroll">
              <Tabs defaultValue="live" className="w-full flex flex-col flex-1 min-h-0 gap-0">
                <TabsList className="flex w-full max-w-5xl mx-auto mb-4 bg-white border border-[#F2F2F2] shadow-[0_2px_12px_rgba(0,0,0,0.04)] rounded-lg p-1.5 h-auto gap-1.5 sm:gap-2 shrink-0 overflow-x-auto hide-scrollbar">
                  <TabsTrigger
                    value="live"
                    className="flex flex-1 items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 rounded-lg bg-[#FFFFFF] text-[#2F2F2F] border border-[#D1D1D6] data-[state=active]:bg-[#702963] data-[state=active]:text-[#FFFFFF] data-[state=active]:border-[#702963] data-[state=active]:font-bold text-xs sm:text-sm font-medium transition-all h-auto font-['Inter'] whitespace-nowrap shrink-0 sm:shrink"
                  >
                    <LayoutDashboard className="w-4 h-4 shrink-0 text-inherit" />
                    <span>Live Monitoring</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="predictive"
                    className="flex flex-1 items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 rounded-lg bg-[#FFFFFF] text-[#2F2F2F] border border-[#D1D1D6] data-[state=active]:bg-[#702963] data-[state=active]:text-[#FFFFFF] data-[state=active]:border-[#702963] data-[state=active]:font-bold text-xs sm:text-sm font-medium transition-all h-auto font-['Inter'] whitespace-nowrap shrink-0 sm:shrink"
                  >
                    <Brain className="w-4 h-4 shrink-0 text-inherit" />
                    <span>Decision Intelligence</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="simulator"
                    className="flex flex-1 items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 rounded-lg bg-[#FFFFFF] text-[#2F2F2F] border border-[#D1D1D6] data-[state=active]:bg-[#702963] data-[state=active]:text-[#FFFFFF] data-[state=active]:border-[#702963] data-[state=active]:font-bold text-xs sm:text-sm font-medium transition-all h-auto font-['Inter'] whitespace-nowrap shrink-0 sm:shrink"
                  >
                    <GitBranch className="w-4 h-4 shrink-0 text-inherit" />
                    <span>Scenario Simulator</span>
                  </TabsTrigger>
                </TabsList>

                {/* Live Monitoring Tab */}
                <TabsContent value="live" className="min-h-0 mt-0 flex-1 overflow-y-auto pr-1 slim-scroll">
                  <div className="grid grid-cols-5 gap-4 items-start pb-4 min-w-[920px]">
                    {/* Left Column: Metrics & Map */}
                    <div className="col-span-3 flex flex-col gap-4">
                      <MetricsBar />
                      <div className="h-[700px]">
                        <StationMap onDataRefresh={handleNodeMapRefresh} />
                      </div>
                    </div>
                    {/* Right Column: Urban Trigger Feed */}
                    <div className="col-span-2">
                      <UrbanTriggerFeed />
                    </div>
                  </div>
                </TabsContent>

                {/* Decision Intelligence Tab */}
                <TabsContent value="predictive" className="min-h-0 flex-1 flex flex-col mt-0">
                  <Tabs defaultValue="forecast" className="w-full flex flex-col flex-1 min-h-0 gap-0">
                    <TabsList className="flex w-fit mx-auto mb-3 bg-white border border-[#F2F2F2] shadow-[0_2px_12px_rgba(0,0,0,0.04)] rounded-lg p-1.5 h-auto gap-2 shrink-0">
                      <TabsTrigger
                        value="forecast"
                        className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FFFFFF] text-[#2F2F2F] border border-[#D1D1D6] data-[state=active]:bg-[#702963] data-[state=active]:text-[#FFFFFF] data-[state=active]:border-[#702963] data-[state=active]:font-bold text-base font-medium transition-all h-auto font-['Inter']"
                      >
                        <BarChart2 className="w-4 h-4 shrink-0 text-inherit" />
                        <span>Passenger Volume Forecast</span>
                      </TabsTrigger>
                      <TabsTrigger
                        value="actions"
                        className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FFFFFF] text-[#2F2F2F] border border-[#D1D1D6] data-[state=active]:bg-[#702963] data-[state=active]:text-[#FFFFFF] data-[state=active]:border-[#702963] data-[state=active]:font-bold text-base font-medium transition-all h-auto font-['Inter']"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0 text-inherit" />
                        <span>Recommended Actions</span>
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="forecast" className="min-h-0 flex-1 flex flex-col mt-0 pb-3">
                      <div className="h-full flex-1 flex flex-col min-h-0">
                        <PredictiveTimeline />
                      </div>
                    </TabsContent>

                    <TabsContent value="actions" className="min-h-0 flex-1 mt-0">
                      <div className="h-full">
                        <ActionPanel refreshSignal={nodeMapRefreshSignal} />
                      </div>
                    </TabsContent>
                  </Tabs>
                </TabsContent>

                {/* Scenario Simulator Tab */}
                <TabsContent value="simulator" className="min-h-0 flex-1 mt-0">
                  <div className="h-full">
                    <SimulatorSandbox />
                  </div>
                </TabsContent>

              </Tabs>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}