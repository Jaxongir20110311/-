'use client';

// Root layout darajasidagi xato: provayderlar ishlamasligi mumkin, shuning uchun matn uch tilda to'g'ridan-to'g'ri yozilgan
export default function GlobalError({ reset }) {
  return (
    <html lang="ru">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#070d1c', color: '#e8eefc', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ textAlign: 'center', padding: 24, maxWidth: 420 }}>
          <h1 style={{ fontSize: 22 }}>Что-то пошло не так · Xatolik yuz berdi · Something went wrong</h1>
          <p style={{ color: '#a7b3cc' }}>Ваши данные в безопасности в этом браузере. Попробуйте перезагрузить страницу.</p>
          <button
            type="button"
            onClick={() => reset()}
            style={{ marginTop: 12, padding: '10px 18px', borderRadius: 12, border: 0, background: '#22c55e', color: '#04120a', fontWeight: 700, cursor: 'pointer' }}
          >
            Повторить · Qayta urinish · Retry
          </button>
        </div>
      </body>
    </html>
  );
}
