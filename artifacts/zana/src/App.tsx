import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Redirect, Route, Switch, Router as WouterRouter } from 'wouter';
import { useSession } from '@/hooks/use-session';
import { ToastProvider } from '@/features/reminders/ToastProvider';
import { ReminderInboxWatcher } from '@/features/reminders/use-reminder-inbox';
import Landing from '@/pages/landing';
import SignIn from '@/pages/signin';
import SignUp from '@/pages/signup';
import Contact from '@/pages/contact';
import Dashboard from './pages/dashboard';
import Projects from '@/pages/projects';
import ProjectBoardPage from '@/pages/project-board-page';
import NotFound from '@/pages/not-found';
import Tasks from '@/pages/tasks';
import Team from '@/pages/team';
import ActivityPage from '@/pages/activity';
import Settings from '@/pages/settings';

const queryClient = new QueryClient();

function AppRoutes() {
  const { user, isLoading } = useSession();

  if (isLoading) {
    return <div className="loading-screen"><div className="spinner" /></div>;
  }

  return (
    <>
      {user && <ReminderInboxWatcher />}
      <WouterRouter>
        <Switch>
          <Route path="/">
            {user ? <Dashboard /> : <Landing />}
          </Route>
          <Route path="/signin" component={SignIn} />
          <Route path="/signup" component={SignUp} />
          <Route path="/contact" component={Contact} />
          <Route path="/projects">
            {user ? <Projects /> : <Redirect to="/signin" />}
          </Route>
          <Route path="/tasks">
            {user ? <Tasks /> : <Redirect to="/signin" />}
          </Route>
          <Route path="/project/:id">
            {user ? <ProjectBoardPage /> : <Redirect to="/signin" />}
          </Route>
          <Route path="/team">
            {user ? <Team /> : <Redirect to="/signin" />}
          </Route>
          <Route path="/activity">
            {user ? <ActivityPage /> : <Redirect to="/signin" />}
          </Route>
          <Route path="/settings">
            {user ? <Settings /> : <Redirect to="/signin" />}
          </Route>
          <Route component={NotFound} />
        </Switch>
      </WouterRouter>
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AppRoutes />
      </ToastProvider>
    </QueryClientProvider>
  );
}