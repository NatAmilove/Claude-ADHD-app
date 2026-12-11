import { useEffect } from 'react';
import { useRoute } from './lib/router';
import { useToday } from './lib/useToday';
import { useStore } from './store/StoreContext';
import { inboxItems } from './store/selectors';
import { needsOnboarding } from './store/onboarding';
import { navigate } from './lib/router';
import { BottomNav, SideNav } from './components/BottomNav';
import { Reminders } from './components/Reminders';
import { UpdateWatcher } from './components/UpdateWatcher';
import { AdminScreen } from './screens/AdminScreen';
import { FeedbackScreen } from './screens/FeedbackScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { TodayScreen } from './screens/TodayScreen';
import { InboxScreen } from './screens/InboxScreen';
import { ProjectScreen } from './screens/ProjectScreen';
import { ListsScreen } from './screens/ListsScreen';
import { TaskScreen } from './screens/TaskScreen';
import { FocusScreen } from './screens/FocusScreen';
import { AccountScreen } from './screens/AccountScreen';
import { ModulesScreen } from './screens/ModulesScreen';
import { HabitsScreen } from './screens/HabitsScreen';
import { TadamScreen } from './screens/TadamScreen';
import { CompanionScreen } from './screens/CompanionScreen';
import { CollectionScreen, CollectionsScreen } from './screens/CollectionsScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { ThinkScreen, ThoughtScreen } from './screens/ThinkScreen';
import { MoreScreen } from './screens/MoreScreen';
import { WishlistScreen } from './screens/WishlistScreen';
import { WorkScreen } from './screens/WorkScreen';
import { ShoppingScreen } from './screens/ShoppingScreen';
import { JoinScreen } from './screens/JoinScreen';
import { GratitudeScreen } from './screens/GratitudeScreen';
import { PrayerScreen } from './screens/PrayerScreen';

export function App() {
  const route = useRoute();
  const today = useToday();
  const { state, dispatch } = useStore();
  const opened = !!state.days[today]?.opened;
  // Każdy dzień, w którym zaglądasz do aplikacji, to iskierka dla towarzysza.
  useEffect(() => {
    if (!opened) dispatch({ type: 'markOpened', date: today });
  }, [today, opened, dispatch]);
  // Ktoś zupełnie nowy zaczyna od krótkiej ankiety (zawsze można ją pominąć).
  const fresh = needsOnboarding(state);
  useEffect(() => {
    if (fresh && route.name === 'today') navigate({ name: 'welcome' }, { replace: true });
  }, [fresh, route.name]);
  const inboxCount = inboxItems(state, today, { query: '', category: 'all' }).length;
  const showNav = route.name !== 'focus' && route.name !== 'welcome';

  return (
    <div className={`app${showNav ? ' with-nav' : ''}${route.name === 'today' ? ' is-dash' : ''}`}>
      {showNav && <SideNav route={route} inboxCount={inboxCount} state={state} />}
      {route.name === 'today' && <TodayScreen today={today} />}
      {route.name === 'inbox' && <InboxScreen today={today} />}
      {route.name === 'task' && <TaskScreen id={route.id} today={today} />}
      {route.name === 'project' && <ProjectScreen id={route.id} today={today} />}
      {route.name === 'lists' && <ListsScreen />}
      {route.name === 'focus' && <FocusScreen id={route.id} />}
      {route.name === 'account' && <AccountScreen mode={route.mode} />}
      {route.name === 'modules' && <ModulesScreen />}
      {route.name === 'habits' && <HabitsScreen today={today} />}
      {route.name === 'tadam' && <TadamScreen today={today} />}
      {route.name === 'companion' && <CompanionScreen today={today} />}
      {route.name === 'collections' && <CollectionsScreen />}
      {route.name === 'collection' && <CollectionScreen id={route.id} />}
      {route.name === 'dates' && <CalendarScreen today={today} />}
      {route.name === 'think' && <ThinkScreen today={today} />}
      {route.name === 'thought' && <ThoughtScreen id={route.id} today={today} />}
      {route.name === 'more' && <MoreScreen />}
      {route.name === 'wishlist' && <WishlistScreen today={today} />}
      {route.name === 'shopping' && <ShoppingScreen />}
      {route.name === 'work' && <WorkScreen />}
      {route.name === 'join' && <JoinScreen token={route.token} />}
      {route.name === 'gratitude' && <GratitudeScreen today={today} />}
      {route.name === 'prayer' && <PrayerScreen />}
      {route.name === 'admin' && <AdminScreen />}
      {route.name === 'feedback' && <FeedbackScreen />}
      {route.name === 'welcome' && <WelcomeScreen />}
      {showNav && <BottomNav route={route} inboxCount={inboxCount} state={state} />}
      <Reminders />
      <UpdateWatcher />
    </div>
  );
}
