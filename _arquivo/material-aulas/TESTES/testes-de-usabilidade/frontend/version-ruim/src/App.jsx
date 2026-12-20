import { Routes, Route } from 'react-router-dom'
import Menu from './pages/Menu'
import Carrinho from './pages/Carrinho'
import Checkout from './pages/Checkout'
import Confirmacao from './pages/Confirmacao'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Menu />} />
      <Route path="/carrinho" element={<Carrinho />} />
      <Route path="/checkout" element={<Checkout />} />
      <Route path="/confirmacao" element={<Confirmacao />} />
    </Routes>
  )
}
