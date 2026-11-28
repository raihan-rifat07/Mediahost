const { renderIndex } = require('../src/server/page')

module.exports = (req, res) => {
  const body = renderIndex(req)
  res.statusCode = 200
  res.setHeader('content-type', 'text/html; charset=utf-8')
  res.setHeader('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=600')
  res.end(body)
}
