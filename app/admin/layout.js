import AdminShell from '@/components/admin/AdminShell';
import './admin.css';

export const metadata = {
  title: 'หลังบ้าน',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }) {
  return <AdminShell>{children}</AdminShell>;
}
