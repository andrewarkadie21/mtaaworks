import { NavLink, Outlet } from 'react-router-dom';
import { Briefcase, Home, LogOut, PlusCircle, Search, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Logo } from './ui';

function navItems(role) {
  if (role === 'worker') {
    return [
      { to: '/dashboard', label: 'Home', Icon: Home, end: true },
      { to: '/dashboard/jobs', label: 'Find work', Icon: Search },
      { to: '/dashboard/profile', label: 'Profile', Icon: User },
    ];
  }
  return [
    { to: '/dashboard', label: 'Home', Icon: Home, end: true },
    { to: '/dashboard/jobs', label: 'My jobs', Icon: Briefcase },
    { to: '/post-job', label: 'Post a job', Icon: PlusCircle },
    { to: '/dashboard/profile', label: 'Profile', Icon: User },
  ];
}

import { NavLink, Outlet } from 'react-router-dom';
import { Briefcase, CalendarCheck, Home, LogOut, PlusCircle, Search, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Logo } from './ui';

function navItems(role) {
  if (role === 'worker') {
    return [
      { to: '/dashboard', label: 'Home', Icon: Home, end: true },
      { to: '/dashboard/jobs', label: 'Find work', Icon: Search },
      { to: '/dashboard/bookings', label: 'Bookings', Icon: CalendarCheck },
      { to: '/dashboard/profile', label: 'Profile', Icon: User },
    ];
  }
  return [
    { to: '/dashboard', label: 'Home', Icon: Home, end: true },
    { to: '/dashboard/jobs', label: 'My jobs', Icon: Briefcase },
    { to: '/post-job', label: 'Post a job', Icon: PlusCircle },
    { to: '/dashboard/bookings', label: 'Bookings', Icon: CalendarCheck },
    { to: '/dashboard/profile', label: 'Profile', Icon: User },
  ];
}