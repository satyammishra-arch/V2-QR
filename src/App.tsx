import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Generator } from './pages/Generator';
import { PublicQR } from './pages/PublicQR';

export default function App() {
  const basename = import.meta.env.BASE_URL || '/';

  return (
    <BrowserRouter basename={basename}>
      <Routes>
        <Route path="/qr" element={<PublicQR />} />
        <Route path="/qr/*" element={<PublicQR />} />
        <Route path="/generator" element={<Generator />} />
        <Route path="/" element={<Navigate to="/generator" replace />} />
        <Route path="*" element={<Navigate to="/generator" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
