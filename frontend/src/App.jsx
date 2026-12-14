import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Decouvrir from './pages/Decouvrir.jsx';
import Pavillons from './pages/Pavillons.jsx';
import Agenda from './pages/Agenda.jsx';
import Actualites from './pages/Actualites.jsx';
import Article from './pages/Article.jsx';
import Exposants from './pages/Exposants.jsx';
import Partenaires from './pages/Partenaires.jsx';
import Inscription from './pages/Inscription.jsx';
import Contact from './pages/Contact.jsx';
import MentionsLegales from './pages/MentionsLegales.jsx';
import NewsletterDesinscription from './pages/NewsletterDesinscription.jsx';
import NotFound from './pages/NotFound.jsx';

// Le back-office est chargé à part : les visiteurs ne téléchargent pas son code.
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin.jsx'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AdminInvitation = lazy(() => import('./pages/admin/AdminInvitation.jsx'));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="decouvrir" element={<Decouvrir />} />
        <Route path="pavillons" element={<Pavillons />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="actualites" element={<Actualites />} />
        <Route path="actualites/:slug" element={<Article />} />
        {/* Anciennes adresses (liens déjà partagés) */}
        <Route path="le-salon" element={<Navigate to="/decouvrir" replace />} />
        <Route path="equipe" element={<Navigate to="/decouvrir#equipe" replace />} />
        <Route path="programme" element={<Navigate to="/pavillons" replace />} />
        <Route path="exposants" element={<Exposants />} />
        <Route path="partenaires" element={<Partenaires />} />
        <Route path="inscription" element={<Inscription />} />
        <Route path="contact" element={<Contact />} />
        <Route path="mentions-legales" element={<MentionsLegales />} />
        <Route path="newsletter/desinscription" element={<NewsletterDesinscription />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route
        path="admin/login"
        element={
          <Suspense fallback={null}>
            <AdminLogin />
          </Suspense>
        }
      />
      <Route
        path="admin/invitation"
        element={
          <Suspense fallback={null}>
            <AdminInvitation />
          </Suspense>
        }
      />
      <Route
        path="admin/*"
        element={
          <Suspense fallback={null}>
            <AdminDashboard />
          </Suspense>
        }
      />
    </Routes>
  );
}
