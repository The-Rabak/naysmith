import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';

const navItems = [
  { to: '/dashboard', label: 'Home', icon: '🏠' },
  { to: '/words', label: 'Words', icon: '📝' },
  { to: '/settings', label: 'Settings', icon: '⚙️' },
] as const;

export default function Layout(): React.JSX.Element {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#f8fafc' }}>
      <div style={{ flex: 1, overflowY: 'auto', paddingBottom: '64px' }}>
        <Outlet />
      </div>
      <nav
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          display: 'flex',
          borderTop: '1px solid #e2e8f0',
          background: '#fff',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          zIndex: 100,
        }}
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            style={({ isActive }) => ({
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '8px 0',
              textDecoration: 'none',
              color: isActive ? '#4F46E5' : '#94a3b8',
              fontSize: '0.65rem',
              fontWeight: isActive ? 600 : 400,
              gap: '2px',
            })}
          >
            <span style={{ fontSize: '1.3rem' }}>{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
