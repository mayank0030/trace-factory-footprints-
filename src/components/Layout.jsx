import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header.jsx';
import BottomNav from './BottomNav.jsx';

export default function Layout() {
  const location = useLocation();
  const hideNav = location.pathname === '/';
  const hideBottom = location.pathname.startsWith('/report/');

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {!hideNav && <Header />}
      <main className={`flex-1 ${!hideNav ? 'pt-14' : ''} ${!hideBottom ? 'pb-20' : 'pb-6'}`}>
        <Outlet />
      </main>
      {!hideBottom && <BottomNav />}
    </div>
  );
}
