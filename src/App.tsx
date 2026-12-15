import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PublicQR } from './pages/PublicQR';

export default function App() {
  const basename = import.meta.env.BASE_URL || '/';

  return (
    <BrowserRouter basename={basename}>
      <Routes>
        <Route path="/qr" element={<PublicQR />} />
        <Route path="/qr/*" element={<PublicQR />} />
        <Route path="*" element={<PublicQR />} />
      </Routes>
    </BrowserRouter>
  );
}
