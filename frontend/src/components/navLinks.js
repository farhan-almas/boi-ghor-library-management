import {
  LayoutGrid, Library, Compass, BookMarked, BarChart3, Receipt, Bell, Settings, BookOpen, Heart, FilePlus2,
} from 'lucide-react';

const links = [
  { to: '/', label: 'My Library', icon: LayoutGrid, end: true },
  { to: '/books', label: 'Books Department', icon: Library },
  { to: '/books?mode=locator', label: 'Find in Library', icon: BookOpen },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/issued', label: 'Issued Books', icon: BookMarked },
  { to: '/request-book', label: 'Request a Book', icon: FilePlus2, teacherOnly: true },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/billing', label: 'Billing', icon: Receipt },
  { to: '/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/notices', label: 'Notices', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const linksFor = (role) => links.filter((link) => !link.teacherOnly || role === 'teacher');
