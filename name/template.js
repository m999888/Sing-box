// https://raw.githubusercontent.com/xream/scripts/main/surge/modules/sub-store-scripts/sing-box/template.js
// 修改版：为订阅代理节点统一指定 domain_resolver

// 示例参数：
// type=组合订阅
// name=机场
// outbound=🕳ℹ️all|all-auto🕳ℹ️hk|hk-auto🏷ℹ️港|hk|hongkong|kong kong|🇭🇰
// DNS：proxy-node-dns

log(`🚀 开始`)

let {
  type,
  name,
  outbound,
  includeUnsupportedProxy,
  url
} = $arguments

log(`传入参数 type: ${type}, name: ${name}, outbound: ${outbound}`)

type = /^1$|col|组合/i.test(type) ? 'collection' : 'subscription'

const parser = ProxyUtils.JSON5 || JSON

log(`① 使用 ${ProxyUtils.JSON5 ? 'JSON5' : 'JSON'} 解析配置文件`)

let config

try {
  config = parser.parse($content ?? $files[0])
} catch (e) {
  log(`${e.message ?? e}`)
  throw new Error(`配置文件不是合法的 ${ProxyUtils.JSON5 ? 'JSON5' : 'JSON'} 格式`)
}

log(`② 获取订阅`)

let proxies = []
let outbounds = []
let endpoints = []
let data = {}

if (url) {
  log(`直接从 URL ${url} 读取订阅`)

  data = await produceArtifact({
    name,
    type,
    platform: 'sing-box',
    produceOpts: {
      'include-unsupported-proxy': includeUnsupportedProxy,
    },
    subscription: {
      name,
      url,
      source: 'remote',
    },
  })
} else {
  log(`将读取名称为 ${name} 的 ${type === 'collection' ? '组合' : ''}订阅`)

  data = await produceArtifact({
    name,
    type,
    platform: 'sing-box',
    produceOpts: {
      'include-unsupported-proxy': includeUnsupportedProxy,
    },
  })

  console.log(data)
}

data = JSON.parse(data)

outbounds = data.outbounds ?? []
endpoints = data.endpoints ?? []

proxies = [...outbounds, ...endpoints]

log(`获取到 ${outbounds.length} 个节点, ${endpoints.length} 个端点`)

log(`③ outbound 规则解析`)

const outboundRules = outbound
  .split('🕳')
  .map(i => i.trim())
  .filter(i => i)
  .map(i => {
    let [outboundPattern, tagPattern = '.*'] = i.split('🏷')

    const tagRegex = createTagRegExp(tagPattern)

    log(`匹配 🏷 ${tagRegex} 的节点将插入匹配 🕳 ${createOutboundRegExp(outboundPattern)} 的 outbound 中`)

    return [outboundPattern, tagRegex]
  })

log(`④ outbound 插入节点`)

if (!Array.isArray(config.outbounds)) {
  config.outbounds = []
}

config.outbounds.map(outbound => {
  outboundRules.map(([outboundPattern, tagRegex]) => {
    const outboundRegex = createOutboundRegExp(outboundPattern)

    if (outboundRegex.test(outbound.tag)) {
      if (!Array.isArray(outbound.outbounds)) {
        outbound.outbounds = []
      }

      const tags = getTags(proxies, tagRegex)

      log(`🕳 ${outbound.tag} 匹配 ${outboundRegex}, 插入 ${tags.length} 个 🏷 匹配 ${tagRegex} 的节点`)

      outbound.outbounds.push(...tags)
    }
  })
})

const compatible_outbound = {
  tag: 'COMPATIBLE',
  type: 'direct',
}

let compatible

log(`⑤ 空 outbounds 检查`)

config.outbounds.map(outbound => {
  outboundRules.map(([outboundPattern, tagRegex]) => {
    const outboundRegex = createOutboundRegExp(outboundPattern)

    if (outboundRegex.test(outbound.tag)) {
      if (!Array.isArray(outbound.outbounds)) {
        outbound.outbounds = []
      }

      if (outbound.outbounds.length === 0) {
        if (!compatible) {
          config.outbounds.push(compatible_outbound)
          compatible = true
        }

        log(`🕳 ${outbound.tag} 的 outbounds 为空, 自动插入 COMPATIBLE(direct)`)

        outbound.outbounds.push(compatible_outbound.tag)
      }
    }
  })
})

log(`⑥ 为订阅代理节点统一指定 DNS 解析器`)

// 只处理真实代理协议，不处理 direct、selector、urltest 等
const proxyTypes = [
  'shadowsocks',
  'vmess',
  'vless',
  'trojan',
  'hysteria',
  'hysteria2',
  'tuic',
  'socks',
  'http',
  'wireguard',
  'ssh'
]

let resolverCount = 0

outbounds.forEach(node => {
  if (proxyTypes.includes(node.type) && node.server) {
    node.domain_resolver = 'proxy-node-dns'
    resolverCount++

    log(`DNS 解析器已指定: ${node.tag} (${node.type})`)
  }
})

log(`共为 ${resolverCount} 个订阅代理节点指定 proxy-node-dns`)

log(`⑦ 写入订阅节点`)

config.outbounds.push(...outbounds)

if (!Array.isArray(config.endpoints)) {
  config.endpoints = []
}

config.endpoints.push(...endpoints)

$content = JSON.stringify(config, null, 2)

function getTags(proxies, regex) {
  return (regex ? proxies.filter(p => regex.test(p.tag)) : proxies).map(p => p.tag)
}

function log(v) {
  console.log(`[📦 sing-box 模板脚本] ${v}`)
}

function createTagRegExp(tagPattern) {
  return new RegExp(
    tagPattern.replace('ℹ️', ''),
    tagPattern.includes('ℹ️') ? 'i' : undefined
  )
}

function createOutboundRegExp(outboundPattern) {
  return new RegExp(
    outboundPattern.replace('ℹ️', ''),
    outboundPattern.includes('ℹ️') ? 'i' : undefined
  )
}

log(`🔚 结束`)
```
