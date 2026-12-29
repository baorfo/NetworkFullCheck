# Kore Net Diag

Plugin de diagnóstico de rede para o Kore: teste de velocidade, verificação de proxies abertos e detecção de vazamentos de conexão, tudo dentro de um painel do hub.

## O que faz

- **Velocidade**: latência/jitter (8 amostras em `speed.cloudflare.com/__down?bytes=0`), download e upload adaptativos com tamanho escolhido a partir de uma amostra inicial (1 MB) e medição oficial em MB/s e Mbps. Download usa `GET /__down?bytes=N`; upload usa `POST /__up` com `application/octet-stream`.
- **Proxies abertos**: sonda as portas locais mais comuns de proxy em `127.0.0.1` (SOCKS, HTTP, mixed — v2rayN, Clash, Privoxy, Tor, Squid e outras) via `fetch` `no-cors` com timeout curto, e consulta flags de `proxy`, `hosting` e `mobile` do IP público (`ip-api.com`).
- **Vazamentos**: compara o IP público entre 6 serviços (`ipwho.is`, `ipinfo.io`, `ipapi.is`, `ident.me`, `cloudflare.com/cdn-cgi/trace`, `1.1.1.1/cdn-cgi/trace`); testa IPv4 vs IPv6 (`4.ident.me`, `6.ident.me`); coleta candidatos ICE de WebRTC via STUN (`stun.l.google.com:19302`, `stun.cloudflare.com:3478`) e sinaliza se o IP público do WebRTC diverge do IP HTTP; consulta o resolvedor DNS via `edns.ip-api.com`; inspeciona headers de `httpbin.org/headers` em busca de `Via`, `X-Forwarded-For`, `Forwarded`, `X-Real-Ip`, `Proxy-Connection` e afins.
- **Botão flutuante de overlay**: um botão `Rede` fica ancorado ao lado do composer do chat (acompanha o retângulo de `[data-component="composer"]` via `ResizeObserver`/`resize` e cai no canto inferior direito quando não há composer visível). O clique abre o diagnóstico num overlay modal sobre a conversa, sem sair do chat; fecha por `Fechar`, `Esc` ou clique no fundo. O painel também continua registrado no hub (`kore.registerPanel`).

## Estrutura

```
kore-net-diag/
  kore.json            manifesto (id, versao, permissoes, repo e branch do hub)
  index.js             bundle gerado (template + data/services.json embutido)
  style.css            tema do painel (prefixo knd-, herda --v2-* do Kore)
  README.md
  install.mjs          instalador/hub (copia para <Kore>/plugins/<id> e registra)
  data/services.json   endpoints e portas comuns (fonte de verdade do bundle)
  src/index.template.js
  src/build.mjs        valida manifesto e regenera index.js
```

O que roda no Kore são apenas `index.js`, `style.css` e `kore.json` — `index.js` já carrega `data/services.json` embutido. A distribuição pelo hub (`https://github.com/baorfo/NetworkFullCheck`, branch `main`) leva os cinco arquivos de topo (`index.js`, `style.css`, `kore.json`, `install.mjs`, `README.md`); `data/` e `src/` são a árvore de desenvolvimento do bundle e só existem no pacote completo local.

Permissões usadas: `ui.inject`, `ui.network`, `storage.read`. O plugin não acessa arquivos nem o daemon; todo tráfego sai pelo `fetch` injetado pelo host.

## Build

```powershell
node src/build.mjs
node --check index.js
```

O build recusa permissão fora da allowlist (`ui.inject`, `ui.network`, `storage.read`), campo ausente no manifesto e `index.js` acima de 512 KB por asset.

## Instalação

Pelo instalador do próprio pacote (formato hub), com o pacote clonado ou baixado do repositório `https://github.com/baorfo/NetworkFullCheck`:

```powershell
node install.mjs                 # instala em %LOCALAPPDATA%\Kore\plugins\kore-net-diag e registra em _installed.json
node install.mjs --dest "C:\temp\kore-net-diag-teste"   # instala em pasta alternativa, sem registrar
node install.mjs --register      # registra em _installed.json mesmo com --dest alternativo
node install.mjs --force         # reescreve mesmo se os arquivos estiverem identicos
```

O instalador é idempotente: arquivos com mesmo SHA-256 são reportados como `inalterado` e não são reescritos. A gravação de `_installed.json` é atômica (`.tmp` + rename) com backup `.bak` e aborta sem sobrescrever se o JSON existente estiver corrompido. Depois de instalar com o Kore aberto, recarregue os plugins pelo hub ou reabra o Kore.

## Como ler os resultados

- **Velocidade**: Mbps = megabits por segundo (1 Mbps = 1.000.000 bits/s). O tamanho oficial do teste é escolhido pelo throughput do warmup; progresso e tamanho aparecem na linha de status.
- **Proxies**: `aberto (HTTP)` = a porta respondeu a uma requisição HTTP opaca; `sem resposta` = a conexão ficou pendurada até o timeout (comum em SOCKS puro ou porta filtrada — o renderer não fala SOCKS diretamente); `fechado` = recusa/erro rápido. As flags de proxy vêm do `ip-api.com` (HTTP); se o host bloquear por mixed content a seção continua e mostra o motivo.
- **Vazamentos**: cada linha traz um selo (`ok`, `atenção`, `alerta`). A linha WebRTC compara o IP público dos candidatos ICE com o IP HTTP; candidatos mDNS (`*.local`) e faixas privadas são ignorados. DNS mostra o resolvedor que respondeu e alerta se estiver em país diferente do IP do cliente. Headers lista qualquer indício de proxy reverso/encaminhamento.

## Limitações conhecidas

- O renderer não expõe sockets TCP crus, então a sonda de portas usa `fetch` HTTP `no-cors`; proxies SOCKS puros tendem a aparecer como `sem resposta` ou `fechado` e são sinalizados para conferência manual.
- Serviços externos podem mudar CORS/limites sem aviso; os endpoints atuais foram medidos em 2026-12-29. `speed.cloudflare.com` limita o download em torno de 90–100 MB por requisição; o plugin usa no máximo 50 MB.
- `ip-api.com` é somente HTTP e pode ser bloqueado conforme a origem do renderer; nesse caso as flags de proxy não aparecem, mas a identidade IP continua coberta pelos demais serviços HTTPS.
