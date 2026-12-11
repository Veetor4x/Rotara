// Tiny Vercel function: the app pings it when the shared demo account is low, so the owner can see it in the runtime logs.
// Deployed together with the web app (see README "Maintainer notes"). It stores nothing.
module.exports = (req, res) => {
  const q = req.query || {}
  console.log('DEMO_FUNDS_LOW ' + JSON.stringify({ where: String(q.where || '').slice(0, 20), bal: String(q.bal || '').slice(0, 10), at: new Date().toISOString() }))
  res.status(204).end()
}
