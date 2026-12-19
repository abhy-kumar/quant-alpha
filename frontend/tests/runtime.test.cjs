const { test } = require('node:test')
const assert = require('node:assert/strict')
const { Readable } = require('node:stream')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const Module = require('node:module')
const esbuild = require('esbuild')
const fs = require('node:fs/promises')
const os = require('node:os')
function load(relative) {
  const filename = path.resolve(relative)
  const code = esbuild.buildSync({ entryPoints: [filename], bundle: true, platform: 'node', format: 'cjs', write: false,
    define: { 'import.meta.url': JSON.stringify(pathToFileURL(filename).href) } }).outputFiles[0].text
  const mod = new Module(filename, module); mod.paths = module.paths; mod._compile(code, filename)
  return mod.exports
}
const auth = load('server/auth.ts')
const login = load('api/login.ts').default
const data = load('api/data.ts').default
const { simulateStrategy, filterUniverse, STRATEGY_PRESETS } = load('src/utils/strategyEngine.ts')
async function call(handler, method, url, body, headers = {}) {
  const req = Readable.from(body ? [JSON.stringify(body)] : [])
  Object.assign(req, { method, url, headers: { host: 'localhost', ...headers }, socket: { remoteAddress: 'test' } })
  const result = { headers: {}, statusCode: 200, setHeader(k,v) { this.headers[k] = v }, end(body) { this.body = body ? JSON.parse(body) : null } }
  await handler(req,result)
  return result
}
test('login fails closed, rejects old browser flag, validates signed cookie and deletes it', async () => {
  delete process.env.AUTH_EMAIL; delete process.env.AUTH_PASSWORD
  assert.equal((await call(login,'POST','/api/login',{email:'anything',password:'anything'})).statusCode,503)
  process.env.AUTH_EMAIL='test@example.invalid';process.env.AUTH_PASSWORD='test-only-secret';process.env.AUTH_SESSION_SECRET='test-only-signing-key'
  const logged = await call(login,'POST','/api/login',{email:process.env.AUTH_EMAIL,password:process.env.AUTH_PASSWORD})
  assert.equal(logged.statusCode,200)
  assert.match(logged.headers['Set-Cookie'],/HttpOnly.*SameSite=Strict/)
  const cookie = logged.headers['Set-Cookie'].split(';')[0]
  assert.equal((await call(login,'GET','/api/login',null,{cookie})).body.authenticated,true)
  assert.equal(auth.authenticated({headers:{cookie:'qa_auth=true; qa_session=qa_session_valid'}}),false)
  assert.equal(auth.authenticated({headers:{cookie:cookie+'corrupt'}}),false)
  assert.match((await call(login,'DELETE','/api/login')).headers['Set-Cookie'],/Max-Age=0/)
})
test('restricted resources reject guests and traversal', async () => {
  assert.equal((await call(data,'GET','/api/data?resource=quant')).statusCode,401)
  assert.equal((await call(data,'GET','/api/data?resource=run&slug=../../password')).statusCode,400)
  assert.equal((await call(data,'GET','/api/data?resource=market')).body.data.some(s => s.Composite_Score != null),false)
})

test('packaged data API reads private files from standalone and repository-root function mounts', async () => {
  const originalDirectory = process.cwd()
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'quant-alpha-function-'))
  const output = esbuild.buildSync({ entryPoints: [path.resolve('api/data.ts')], bundle: true, platform: 'node', format: 'esm', write: false }).outputFiles[0].text
  try {
    for (const prefix of ['', 'frontend']) {
      const project = path.join(temporary, prefix)
      const apiDirectory = path.join(project, 'api')
      const publicDirectory = path.join(project, 'public')
      await fs.mkdir(apiDirectory, { recursive: true })
      await fs.mkdir(publicDirectory, { recursive: true })
      await fs.writeFile(path.join(apiDirectory, 'data.mjs'), output)
      await fs.writeFile(path.join(publicDirectory, 'market_data.json'), JSON.stringify({ data: [{ Ticker: 'TEST.NS', Price: 100, Composite_Score: 9, Ranking_Factors: {quality: 9}, Ranking_Eligible: {short: true} }] }))
      const handler = (await import(pathToFileURL(path.join(apiDirectory, 'data.mjs')).href)).default
      process.chdir(temporary)
      const result = await call(handler, 'GET', '/api/data?resource=market')
      assert.equal(result.statusCode, 200)
      assert.equal(result.body.data[0].Price, 100)
      assert.equal(result.body.data[0].Composite_Score, null)
      assert.equal(result.body.data[0].Ranking_Factors, null)
      assert.equal(result.body.data[0].Ranking_Eligible, null)
    }
  } finally {
    process.chdir(originalDirectory)
    assert(path.resolve(temporary).startsWith(path.resolve(os.tmpdir()) + path.sep))
    await fs.rm(temporary, { recursive: true, force: true })
  }
})
test('strategy history pages fit the hosted response limit and validate bounds', async () => {
  const cookie = 'qa_session=' + auth.newSession()
  const index = await call(data,'GET','/api/data?resource=strategies',null,{cookie})
  assert(index.body.pages > 0)
  for (let page=0;page<index.body.pages;page++) {
    const result = await call(data,'GET',`/api/data?resource=strategies&page=${page}`,null,{cookie})
    assert.equal(result.statusCode,200)
    assert(Buffer.byteLength(JSON.stringify(result.body)) < 4_000_000)
    assert(result.body.dates.length <= 10)
  }
  assert.equal((await call(data,'GET','/api/data?resource=strategies&page=-1',null,{cookie})).statusCode,400)
})
const stock = { Ticker:'A.NS',Price:100,Piotroski_F:8,'ROE_%':25,Debt_to_Equity:50,'P/E':20,RS_Percentile:90,RSI_Value:55,Sig_Price_vs_SMA50:1,Sig_VPT:1,Tech_Score:8,Fund_Score:8,Composite_Score:8,ATR_Value:4,Vol_60D:20 }
const config = { ...STRATEGY_PRESETS.quality, topN:1, minMomentumRank:0, maxDebtEquity:.6 }
test('debt units are normalized and missing fundamentals fail filters', () => {
  assert.equal(filterUniverse([stock],config).length,1)
  assert.equal(filterUniverse([{...stock,Debt_to_Equity:70}],config).length,0)
  assert.equal(filterUniverse([{...stock,'ROE_%':undefined}],config).length,0)
})
function history(close=[100,100,80,80]) {
  const dates=['2025-01-01','2025-01-02','2025-01-03','2025-01-06']
  return { dates,benchmark:[100,100,100,100],prices:Object.fromEntries(dates.map((d,i)=>[d,{'A.NS':close[i]}])),factors:{'2025-01-01':[stock]} }
}
test('sandbox uses real losses, close-triggered ATR stops and transaction costs', () => {
  const result = simulateStrategy(history(),{...config,stopLossAtr:2})
  assert(result.chart.at(-1).portfolio < 81)
  assert.equal(result.trades[0].exitPrice,80)
  assert.equal(result.trades[0].exitReason,'Stop-Loss')
  assert(result.trades[0].returnPct < -20)
})
test('sandbox never fabricates a benchmark or forces unmatched stocks', () => {
  assert.equal(simulateStrategy(null,config).chart.length,0)
  const result = simulateStrategy(history(),{...config,minPiotroski:9})
  assert.equal(result.trades.length,0)
  assert.match(result.message,/No historical stocks/)
  assert(result.chart.at(-1).portfolio < 101)
})
test('only prior factor snapshots can enter historical positions', () => {
  const h=history(); h.factors={'2025-01-06':[stock]}
  assert.equal(simulateStrategy(h,config).trades.length,0)
})
test('take-profit uses the observed close and weighting changes realized holdings', () => {
  const result=simulateStrategy(history([100,100,140,140]),{...config,takeProfitPct:25})
  assert.equal(result.trades[0].exitPrice,140)
  assert.equal(result.trades[0].exitReason,'Take-Profit')
  const h=history([100,100,200,200]); h.factors['2025-01-01'].push({...stock,Ticker:'B.NS',Vol_60D:80})
  h.dates.forEach(d => {h.prices[d]['B.NS']=100})
  const equal=simulateStrategy(h,{...config,topN:2,weightingScheme:'equal'})
  const vol=simulateStrategy(h,{...config,topN:2,weightingScheme:'volatility_parity'})
  assert(vol.chart.at(-1).portfolio > equal.chart.at(-1).portfolio)
})

test('debt display units preserve zero, convert Yahoo percentages and reject missing values', () => {
  const { debtEquityRatio } = load('src/utils/formatters.ts')
  assert.equal(debtEquityRatio(161.98), 1.6198)
  assert.equal(debtEquityRatio(0), 0)
  assert.equal(debtEquityRatio(undefined), null)
  assert.equal(debtEquityRatio(null), null)
  assert.equal(debtEquityRatio(NaN), null)
})

test('shared text and chart-label colors meet 4.5:1 contrast in both themes', async () => {
  const css = await fs.readFile('src/index.css', 'utf8')
  const luminance = hex => {
    const channels = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255)
      .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    return channels.reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0)
  }
  for (const theme of [':root', '.dark']) {
    const block = css.slice(css.indexOf(`${theme} {`)).split('}')[0]
    const colors = Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map(match => [match[1], match[2]]))
    for (const text of ['text', 'text-2', 'text-3', 'text-4', 'brand', 'green', 'red', 'amber', 'chart-blue', 'chart-purple', 'chart-teal', 'chart-orange', 'chart-pink', 'chart-indigo']) {
      for (const surface of ['bg', 'surface', 'surface-2']) {
        const [low, high] = [luminance(colors[text]), luminance(colors[surface])].sort((a, b) => a - b)
        assert.ok((high + .05) / (low + .05) >= 4.5, `${theme} ${text} on ${surface}`)
      }
    }
  }
})

test('ranking uses the selected horizon, preserves zero, excludes incomplete data and never forces three picks', () => {
  const {topRanked,horizonScore,horizonConviction}=load('src/utils/ranking.ts')
  const rows=[
    {Ticker:'A.NS',Sector:'Technology',Composite_Score_Tech:9,Composite_Score_Long:6,Tactical_Conviction:'Buy',Conviction_Long:'Hold',Ranking_Eligible:{short:true,long:true}},
    {Ticker:'B.NS',Sector:'Technology',Composite_Score_Tech:6,Composite_Score_Long:9,Tactical_Conviction:'Hold',Conviction_Long:'Buy',Ranking_Eligible:{short:true,long:true}},
    {Ticker:'C.NS',Sector:'Technology',Composite_Score_Tech:10,Composite_Score_Long:10,Tactical_Conviction:'Buy',Conviction_Long:'Buy',Ranking_Eligible:{short:false,long:false}},
  ]
  assert.deepEqual(topRanked(rows,'short').map(r=>r.Ticker),['A.NS'])
  assert.deepEqual(topRanked(rows,'long').map(r=>r.Ticker),['B.NS'])
  assert.equal(horizonScore({...rows[0],Composite_Score_Tech:0},'short'),0)
  assert.equal(horizonConviction(rows[0],'long'),'Hold')
})

test('score history never mixes model versions or substitutes another horizon', () => {
  const {horizonHistory}=load('src/utils/ranking.ts')
  const history=[
    {date:'2026-09-29',composite:9,composite_tech:8,composite_fund:7},
    {date:'2026-09-30',model_version:'ranking-v3.0',composite:6,composite_tech:0,composite_fund:5},
    {date:'2026-10-01',model_version:'ranking-v3.0',composite:7,composite_fund:6},
  ]
  assert.deepEqual(horizonHistory(history,'ranking-v3.0','short').map(r=>r.composite),[0])
  assert.deepEqual(horizonHistory(history,'ranking-v3.0','long').map(r=>r.composite),[5,6])
})
const chart = load('api/chart.ts').default
test('chart API accepts only listed-symbol GET requests and sends no cross-origin headers', async () => {
  for (const ticker of ['', 'AAPL', '../x', 'A.NS,B.NS', 'A'.repeat(40) + '.NS', 'a.ns'])
    assert.equal((await call(chart,'GET','/api/chart?ticker=' + encodeURIComponent(ticker))).statusCode,400)
  const rejected = await call(chart,'GET','/api/chart?ticker=A.NS&period=10y')
  assert.equal(rejected.statusCode,400)
  assert.equal(rejected.headers['Cache-Control'],'no-store')
  assert.equal(Object.keys(rejected.headers).some(name => /^access-control/i.test(name)),false)
  assert.equal((await call(chart,'POST','/api/chart?ticker=A.NS')).statusCode,405)
})
test('login rejects unparsable origins and rate-limits each visitor separately on the host', async () => {
  process.env.AUTH_EMAIL='test@example.invalid';process.env.AUTH_PASSWORD='test-only-secret'
  for (const origin of ['null','not a url','https://evil.example'])
    assert.equal((await call(login,'POST','/api/login',{email:'a',password:'b'},{origin})).statusCode,403)
  process.env.VERCEL='1'
  try {
    let last
    for (let i=0;i<12;i++) last = await call(login,'POST','/api/login',{email:'a',password:'b'},{'x-real-ip':'203.0.113.7'})
    assert.equal(last.statusCode,429)
    assert.equal((await call(login,'POST','/api/login',{email:'a',password:'b'},{'x-real-ip':'203.0.113.8'})).statusCode,401)
  } finally { delete process.env.VERCEL }
})
test('guest market data revalidates with an ETag and never leaks scores into the cached body', async () => {
  const first = await call(data,'GET','/api/data?resource=market')
  assert.equal(first.statusCode,200)
  assert.match(first.headers['Cache-Control'],/no-cache/)
  assert.equal(first.body.data.some(s => s.Composite_Score != null || s.Conviction != null),false)
  const again = await call(data,'GET','/api/data?resource=market',null,{'if-none-match':first.headers.ETag})
  assert.equal(again.statusCode,304)
  assert.equal(again.body,null)
  const cookie = 'qa_session=' + auth.newSession()
  const member = await call(data,'GET','/api/data?resource=market',null,{cookie,'if-none-match':first.headers.ETag})
  assert.equal(member.statusCode,200)
  assert.match(member.headers['Cache-Control'],/no-store/)
  assert.equal(member.body.data.some(s => s.Composite_Score != null),true)
})
test('rating explanations state rank, drivers, red flags and missing data in plain words', () => {
  const { explainRating } = load('src/utils/explain.ts')
  const base = { Ticker:'A.NS', Sector:'Industrials', Conviction:'Buy', Composite_Score:6.1,
    Ranking_Factors:{quality:8.4,value:2.1,momentum:7.0,trend:5.0,stability:5.2},
    Ranking_Percentiles:{balanced:82}, Ranking_Coverage:{balanced:1}, Ranking_Eligible:{balanced:true}, Red_Flags:[] }
  const buy = explainRating(base)
  assert.match(buy.headline,/Rated Buy: it ranks in the top 18%/)
  assert.ok(buy.points.some(p => /Helped by very strong quality \(8\.4\) and strong momentum \(7\.0\)/.test(p)))
  assert.ok(buy.points.some(p => /Held back by very weak value \(2\.1\)/.test(p)))
  assert.ok(buy.points.some(p => /Strong Buy needs the top 10%/.test(p)))
  const low = explainRating({ ...base, Conviction:'Caution', Ranking_Percentiles:{balanced:39}, Red_Flags:['Negative trailing earnings'] })
  assert.match(low.headline,/bottom 39%/)
  assert.ok(low.points.some(p => /red flag: negative trailing earnings/.test(p)))
  const thin = explainRating({ ...base, Conviction:'Insufficient data', Ranking_Eligible:{balanced:false}, Ranking_Coverage:{balanced:.55} })
  assert.match(thin.headline,/Not rated: only 55% of the inputs/)
  assert.equal(explainRating({ ...base, Sector:'ETF' }),null)
})
test('a closed-market answer is never cached past the opening bell', () => {
  const { closedCacheSeconds } = load('api/live_data.ts')
  assert.deepEqual(closedCacheSeconds(2,0,0,false),{browser:60,edge:300})      // night: full cache
  assert.deepEqual(closedCacheSeconds(9,13,0,false),{browser:60,edge:120})     // two minutes to open
  assert.deepEqual(closedCacheSeconds(9,14,50,false),{browser:10,edge:10})
  assert.deepEqual(closedCacheSeconds(16,0,0,false),{browser:60,edge:300})     // after the close
  assert.deepEqual(closedCacheSeconds(9,14,50,true),{browser:60,edge:300})     // holiday or weekend
})

test('balanced horizon ranking, explanations, and strategy momentum scaling work accurately', () => {
  const { eligibleRanked, horizonHistory } = load('src/utils/ranking.ts')
  const { explainRating } = load('src/utils/explain.ts')
  const { extractFactorDimensions } = load('src/utils/factors.ts')
  const rows = [
    { Ticker: 'BAL.NS', Sector: 'Technology', Composite_Score: 8.2, Composite_Score_Tech: 5.1, Composite_Score_Long: 6.2,
      Conviction: 'Strong Buy', Tactical_Conviction: 'Hold', Conviction_Long: 'Buy',
      Ranking_Eligible: { short: true, balanced: true, long: true },
      Ranking_Percentiles: { short: 52, balanced: 95, long: 78 },
      Ranking_Coverage: { short: 0.9, balanced: 0.95, long: 0.85 },
      Ranking_Factors: { quality: 8.5, value: 7.5, momentum: 8.1, trend: 6.0, stability: 7.2 },
      'ROE_%': 24.5, 'ROCE_%': 28.0, Momentum_12M: 0.42, Vol_60D: 18.2, Red_Flags: [] },
    { Ticker: 'LOW.NS', Sector: 'Energy', Composite_Score: 4.0, Conviction: 'Caution',
      Ranking_Eligible: { short: true, balanced: true, long: true } },
  ]
  assert.deepEqual(eligibleRanked(rows, 'balanced').map(r => r.Ticker), ['BAL.NS'])
  assert.match(explainRating(rows[0], 'short').headline, /Rated Hold/)
  assert.match(explainRating(rows[0], 'long').headline, /Rated Buy/)
  assert.deepEqual(horizonHistory([{ date: '2026-10-01', model_version: 'ranking-v3.0', composite: 8.2, composite_tech: 5.1, composite_fund: 6.2 }], 'ranking-v3.0', 'balanced').map(r => r.composite), [8.2])
  const dims = extractFactorDimensions(rows[0])
  assert.match(dims.find(d => d.key === 'quality').rawDesc, /ROE 24\.5%/)
  assert.match(dims.find(d => d.key === 'momentum').rawDesc, /12M 42\.0%/)
  assert.match(dims.find(d => d.key === 'stability').rawDesc, /Vol 18\.2%/)

  // Default momentum preset permits normal leverage instead of filtering to zero-debt only.
  assert.ok(STRATEGY_PRESETS.momentum.maxDebtEquity >= 1.0)
  const slow = filterUniverse([{ ...stock, Momentum_6M: 0.0 }], { ...STRATEGY_PRESETS.momentum, maxDebtEquity: 1.5, minMomentumRank: 0 })
  const fast = filterUniverse([{ ...stock, Momentum_6M: 0.5 }], { ...STRATEGY_PRESETS.momentum, maxDebtEquity: 1.5, minMomentumRank: 0 })
  assert.ok(fast[0].score - slow[0].score > 0.5)
})
