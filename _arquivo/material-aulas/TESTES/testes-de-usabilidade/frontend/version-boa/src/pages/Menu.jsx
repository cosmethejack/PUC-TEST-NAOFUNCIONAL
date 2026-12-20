import { useState, useEffect, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import { CartContext } from '../CartContext'

const API = '/api'
const CATEGORIAS = ['Todas', 'classica', 'especial', 'vegana', 'premium', 'doce']
const CATEGORIA_LABELS = { classica: 'Clássica', especial: 'Especial', vegana: 'Vegana', premium: 'Premium', doce: 'Doce' }

export default function Menu() {
  const [pizzas, setPizzas] = useState([])
  const [loading, setLoading] = useState(true)
  const [categoria, setCategoria] = useState('Todas')
  const [busca, setBusca] = useState('')
  const [toast, setToast] = useState(null)
  const { cart, dispatch } = useContext(CartContext)
  const navigate = useNavigate()

  const totalItens = cart.reduce((sum, i) => sum + i.quantidade, 0)

  useEffect(() => {
    fetch(`${API}/pizzas`)
      .then(r => r.json())
      .then(data => { setPizzas(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  const adicionar = (pizza) => {
    dispatch({ type: 'ADD', pizza })
    setToast(`✓ ${pizza.nome} adicionada ao carrinho!`)
    setTimeout(() => setToast(null), 2500)
  }

  const filtered = pizzas.filter(p => {
    const matchCat = categoria === 'Todas' || p.categoria === categoria
    const matchBusca = busca === '' || p.nome.toLowerCase().includes(busca.toLowerCase()) || p.descricao.toLowerCase().includes(busca.toLowerCase())
    return matchCat && matchBusca
  })

  return (
    <div>
      <header className="header">
        <h1>🍕 PizzaExpress</h1>
        <nav className="header-nav">
          <button className="cart-btn" onClick={() => navigate('/carrinho')}>
            Carrinho
            {totalItens > 0 && <span className="cart-badge">{totalItens}</span>}
          </button>
        </nav>
      </header>

      {toast && <div className="toast">{toast}</div>}

      <main className="container">
        <div className="search-bar">
          <input
            type="text"
            placeholder="Buscar pizza..."
            value={busca}
            onChange={e => setBusca(e.target.value)}
          />
        </div>
        <div className="categoria-tabs">
          {CATEGORIAS.map(c => (
            <button key={c} className={`tab ${categoria === c ? 'active' : ''}`} onClick={() => setCategoria(c)}>
              {CATEGORIA_LABELS[c] || c}
            </button>
          ))}
        </div>
        {loading ? <p>Carregando...</p> : filtered.length === 0 ? <p>Nenhuma pizza encontrada.</p> : (
          <div className="pizza-grid">
            {filtered.map(p => (
              <div key={p.id} className="pizza-card">
                <div className="pizza-emoji">🍕</div>
                {p.vegetariana && <span className="vegetariana-badge">🌿 Vegetariana</span>}
                <h3>{p.nome}</h3>
                <p className="pizza-desc">{p.descricao}</p>
                <div className="pizza-footer">
                  <span className="pizza-price">R$ {p.preco.toFixed(2)}</span>
                  <button onClick={() => adicionar(p)}>Adicionar</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
