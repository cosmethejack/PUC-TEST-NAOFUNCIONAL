import { useNavigate, useLocation } from 'react-router-dom'

export default function Confirmacao() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const order = state?.order

  return (
    <div>
      <header className="header">
        <h1>🍕 PizzaExpress</h1>
      </header>
      <main className="container confirmation-page">
        <div className="confirm-icon">🎉</div>
        <h2>Pedido confirmado!</h2>
        {order && (
          <>
            <div className="order-number">
              Pedido <strong>#{order.id}</strong>
            </div>
            <div className="order-eta">
              ⏱ Tempo estimado: <strong>{order.tempo_estimado}</strong>
            </div>
            <div className="order-summary">
              <h3>Resumo do pedido</h3>
              {order.itens?.map((item, i) => (
                <div key={i} className="summary-item">
                  <span>{item.quantidade}x {item.nome}</span>
                  <span>R$ {item.subtotal?.toFixed(2)}</span>
                </div>
              ))}
              {order.desconto > 0 && (
                <div className="summary-item discount">
                  <span>Desconto ({order.cupom_aplicado})</span>
                  <span>- R$ {order.desconto.toFixed(2)}</span>
                </div>
              )}
              <div className="summary-item total-row">
                <strong>Total</strong>
                <strong>R$ {order.total?.toFixed(2)}</strong>
              </div>
            </div>
            <p className="confirm-address">📍 Entregando em: {order.endereco}</p>
          </>
        )}
        <button className="btn-secondary" onClick={() => navigate('/')}>Fazer novo pedido</button>
      </main>
    </div>
  )
}
