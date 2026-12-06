import { useEffect } from 'react';
import { useRoute } from './lib/router';
import { useToday } from './lib/useToday';
import { useStore } from './store/StoreContext';
import { inboxItems } from './store/selectors';
import { BottomNav } from './components/BottomNav';
import { TodayScreen } from './screens/TodayScreen';
import { InboxScreen } from './screens/InboxScreen';
import { TaskScreen } from './screens/TaskScreen';
import { FocusScreen } from './screens/FocusScreen';
import { AccountScreen } from './screens/AccountScreen';
import { ModulesScreen } from './screens/ModulesScreen';
import { HabitsScreen } from './screens/HabitsScreen';
import { TadamScreen } from './screens/TadamScreen';
import { CompanionScreen } from './screens/CompanionScreen';
import { moduleOn } from './data/modules';

export function App() {
  const route = useRoute();
  const today = useToday();
  const { state, dispatch } = useStore();
  const opened = !!state.days[today]?.opened;
  // Każdy dzień, w którym zaglądasz do aplikacji, to iskierka dla towarzysza.
  useEffect(() => {
    if (!opened) dispatch({ type: 'markOpened', date: today });
  }, [today, opened, dispatch]);
  const inboxCount = inboxItems(state, today, { query: '', category: 'all' }).length;
  const showNav = route.name !== 'focus';

  return (
    <div className={`app${showNav ? ' with-nav' : ''}`}>
      {route.name === 'today' && <TodayScreen today={today} />}
      {route.name === 'inbox' && <InboxScreen today={today} />}
      {route.name === 'task' && <TaskScreen id={route.id} today={today} />}
      {route.name === 'focus' && <FocusScreen id={route.id} />}
      {route.name === 'account' && <AccountScreen />}
      {route.name === 'modules' && <ModulesScreen />}
      {route.name === 'habits' && <HabitsScreen today={today} />}
      {route.name === 'tadam' && <TadamScreen today={today} />}
      {route.name === 'companion' && <CompanionScreen today={today} />}
      {showNav && <BottomNav route={route} inboxCount={inboxCount} habits={moduleOn(state, 'habits')} companion={moduleOn(state, 'companion')} />}
    </div>
  );
}
