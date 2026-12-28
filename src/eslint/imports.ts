import {
  getAstChild,
  getAstNodeArray,
  getMemberCallName,
  getStaticPropertyName,
  getStringProp,
  isAstNode,
  unwrapTypeExpression,
  type MatcherKind,
} from './ast.js'
import type { TsMatchAstNode, TsMatchRuleContext } from './types.js'

const TS_MATCH_PACKAGES = new Set([
  '@openwaggle/ts-match',
  '@openwaggle/ts-match/match',
  '@openwaggle/ts-match/match-by',
])

const MATCHER_EXPORT_KINDS: Readonly<Record<string, MatcherKind>> = {
  match: 'match',
  matchAsync: 'matchAsync',
  matcher: 'matcher',
  matchBy: 'matchBy',
  matchByAsync: 'matchByAsync',
  matcherBy: 'matcherBy',
}

function toMatcherKind(name: string | undefined): MatcherKind | undefined {
  if (name === undefined || !Object.hasOwn(MATCHER_EXPORT_KINDS, name)) return undefined
  return MATCHER_EXPORT_KINDS[name]
}

export interface ImportedMatchers {
  readonly directNames: Map<string, Map<MatcherKind, Set<TsMatchAstNode>>>
  readonly namespaceNames: Map<string, Set<TsMatchAstNode>>
}

export function createImportedMatchers(): ImportedMatchers {
  return { directNames: new Map(), namespaceNames: new Map() }
}

function addBinding(map: Map<string, Set<TsMatchAstNode>>, name: string, node: TsMatchAstNode) {
  let set = map.get(name)
  if (!set) {
    set = new Set()
    map.set(name, set)
  }
  set.add(node)
}

function addDirectBinding(matchers: ImportedMatchers, kind: MatcherKind, localName: string, node: TsMatchAstNode) {
  let byKind = matchers.directNames.get(localName)
  if (!byKind) {
    byKind = new Map()
    matchers.directNames.set(localName, byKind)
  }
  let set = byKind.get(kind)
  if (!set) {
    set = new Set()
    byKind.set(kind, set)
  }
  set.add(node)
}

function recordImportSpecifier(specifier: TsMatchAstNode, matchers: ImportedMatchers) {
  if (specifier.type === 'ImportNamespaceSpecifier') {
    const local = getAstChild(specifier, 'local')
    const localName = local ? getStringProp(local, 'name') : undefined
    if (localName) addBinding(matchers.namespaceNames, localName, specifier)
    return
  }
  if (specifier.type !== 'ImportSpecifier' || getStringProp(specifier, 'importKind') === 'type') return
  const kind = toMatcherKind(getStaticPropertyName(getAstChild(specifier, 'imported'), false))
  const local = getAstChild(specifier, 'local')
  const localName = local ? getStringProp(local, 'name') : undefined
  if (!kind || !localName) return

  addDirectBinding(matchers, kind, localName, specifier)
}

export function recordTsMatchImport(node: TsMatchAstNode, matchers: ImportedMatchers) {
  if (getStringProp(node, 'importKind') === 'type') return
  const source = getAstChild(node, 'source')
  const sourceValue = source?.type === 'Literal' && typeof source.value === 'string' ? source.value : undefined
  if (!sourceValue || !TS_MATCH_PACKAGES.has(sourceValue)) return

  for (const specifier of getAstNodeArray(node, 'specifiers')) {
    recordImportSpecifier(specifier, matchers)
  }
}

function extractLocalIdentifierName(node: TsMatchAstNode | undefined) {
  if (!node) return undefined
  if (node.type === 'Identifier') return getStringProp(node, 'name')
  if (node.type === 'AssignmentPattern') {
    const left = getAstChild(node, 'left')
    return left?.type === 'Identifier' ? getStringProp(left, 'name') : undefined
  }
  return undefined
}

function recordRequireObjectPattern(pattern: TsMatchAstNode, declarator: TsMatchAstNode, matchers: ImportedMatchers) {
  for (const prop of getAstNodeArray(pattern, 'properties')) {
    if (prop.type !== 'Property') continue
    const kind = toMatcherKind(getStaticPropertyName(getAstChild(prop, 'key'), prop.computed === true))
    const localName = extractLocalIdentifierName(getAstChild(prop, 'value'))
    if (!kind || !localName) continue
    addDirectBinding(matchers, kind, localName, declarator)
  }
}

function extractRequireCallSource(node: TsMatchAstNode | undefined) {
  const unwrapped = unwrapTypeExpression(node)
  if (!unwrapped || unwrapped.type !== 'CallExpression') return undefined
  const callee = unwrapTypeExpression(getAstChild(unwrapped, 'callee'))
  if (!callee || callee.type !== 'Identifier' || getStringProp(callee, 'name') !== 'require') return undefined
  const firstArg = getAstNodeArray(unwrapped, 'arguments')[0]
  return firstArg?.type === 'Literal' && typeof firstArg.value === 'string' ? firstArg.value : undefined
}

function recordMemberRequire(declarator: TsMatchAstNode, init: TsMatchAstNode, matchers: ImportedMatchers) {
  const sourceValue = extractRequireCallSource(getAstChild(init, 'object'))
  if (!sourceValue || !TS_MATCH_PACKAGES.has(sourceValue)) return
  const kind = toMatcherKind(getMemberCallName(init))
  const id = getAstChild(declarator, 'id')
  const localName = id?.type === 'Identifier' ? getStringProp(id, 'name') : undefined
  if (!kind || !localName) return

  addDirectBinding(matchers, kind, localName, declarator)
}

export function recordTsMatchRequire(node: TsMatchAstNode, matchers: ImportedMatchers) {
  if (node.type !== 'VariableDeclarator') return
  const init = unwrapTypeExpression(getAstChild(node, 'init'))
  if (!init) return
  if (init.type === 'MemberExpression') {
    recordMemberRequire(node, init, matchers)
    return
  }

  const sourceValue = extractRequireCallSource(init)
  if (!sourceValue || !TS_MATCH_PACKAGES.has(sourceValue)) return

  const id = getAstChild(node, 'id')
  if (!id) return
  if (id.type === 'Identifier') {
    const localName = getStringProp(id, 'name')
    if (localName) addBinding(matchers.namespaceNames, localName, node)
    return
  }
  if (id.type === 'ObjectPattern') recordRequireObjectPattern(id, node, matchers)
}

function resolveScopeVariable(scopeObj: unknown, name: string) {
  let current: unknown = scopeObj
  while (typeof current === 'object' && current !== null) {
    const set = 'set' in current ? current.set : undefined
    if (set instanceof Map && set.has(name)) {
      const value: unknown = set.get(name)
      return value
    }
    current = 'upper' in current ? current.upper : undefined
  }
  return undefined
}

function callGetScope(sourceCode: unknown, node: TsMatchAstNode) {
  if (typeof sourceCode !== 'object' || sourceCode === null || !('getScope' in sourceCode)) return undefined
  const getScope = sourceCode.getScope
  if (typeof getScope !== 'function') return undefined
  const scope: unknown = Reflect.apply(getScope, sourceCode, [node])
  return scope
}

function isBindingMatch(
  identifierNode: TsMatchAstNode,
  name: string,
  expectedDefNodes: Set<TsMatchAstNode> | undefined,
  context: TsMatchRuleContext,
) {
  if (!expectedDefNodes || expectedDefNodes.size === 0) return false

  try {
    const scope = callGetScope(context.sourceCode, identifierNode)
    if (scope === undefined) return true
    const variable: unknown = resolveScopeVariable(scope, name)
    if (typeof variable !== 'object' || variable === null || !('defs' in variable) || !Array.isArray(variable.defs)) {
      return false
    }
    if (variable.defs.length === 0) return false
    return variable.defs.some(
      (def: unknown) =>
        typeof def === 'object' &&
        def !== null &&
        'node' in def &&
        isAstNode(def.node) &&
        expectedDefNodes.has(def.node),
    )
  } catch {
    return true
  }
}

function resolveMemberMatcherTarget(member: TsMatchAstNode, matchers: ImportedMatchers, context: TsMatchRuleContext) {
  if (member.optional === true) return undefined
  const object = unwrapTypeExpression(getAstChild(member, 'object'))
  const kind = toMatcherKind(getMemberCallName(member))
  if (!object || !kind) return undefined

  const inlineRequireSource = extractRequireCallSource(object)
  if (inlineRequireSource && TS_MATCH_PACKAGES.has(inlineRequireSource)) return kind

  if (object.type !== 'Identifier') return undefined
  const nsName = getStringProp(object, 'name')
  if (!nsName || !isBindingMatch(object, nsName, matchers.namespaceNames.get(nsName), context)) return undefined
  return kind
}

function resolveMatcherTarget(
  expression: TsMatchAstNode | undefined,
  matchers: ImportedMatchers,
  context: TsMatchRuleContext,
): MatcherKind | undefined {
  const unwrapped = unwrapTypeExpression(expression)
  if (!unwrapped) return undefined

  if (unwrapped.type === 'Identifier') {
    const name = getStringProp(unwrapped, 'name')
    if (!name) return undefined
    const byKind = matchers.directNames.get(name)
    if (!byKind) return undefined
    for (const [kind, defNodes] of byKind) {
      if (isBindingMatch(unwrapped, name, defNodes, context)) return kind
    }
    return undefined
  }

  return unwrapped.type === 'MemberExpression' ? resolveMemberMatcherTarget(unwrapped, matchers, context) : undefined
}

function isMatcherByFactoryCall(node: TsMatchAstNode, matchers: ImportedMatchers, context: TsMatchRuleContext) {
  if (node.type !== 'CallExpression') return false
  return resolveMatcherTarget(getAstChild(node, 'callee'), matchers, context) === 'matcherBy'
}

export function classifyMatcherRootCall(
  node: TsMatchAstNode,
  matchers: ImportedMatchers,
  context: TsMatchRuleContext,
): MatcherKind | undefined {
  if (node.type !== 'CallExpression') return undefined
  const callee = unwrapTypeExpression(getAstChild(node, 'callee'))
  if (!callee) return undefined

  if (isMatcherByFactoryCall(callee, matchers, context)) return 'matcherBy'

  const direct = resolveMatcherTarget(callee, matchers, context)
  return direct === 'matcherBy' ? undefined : direct
}
