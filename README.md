<div align="center">
    <h1>
       Bruno Report Viewer
    </h1>
    <img src="./public/logo.png" width="256" />
    <p>
      <div>BrunoのJSONレポートをブラウザでサッと確認するためのビューア。</div>
      <div>testsで記載されたテスト結果を確認するための<b>最短経路</b>を提供する。</div>
    </p>
</div>

> [!WARNING]
> [BrunoのJSONレポート]すべてを表示することは目的としていません。

[BrunoのJSONレポート]: https://docs.usebruno.com/bru-cli/builtInReporters#json-report

## サポート環境


| 環境 | バージョン   |
| ---- | ------------ |
| [Bun]  | v1.3 以上    |
| [Bruno CLI]  | v2.14.2 以上 |


[Bun]: https://bun.sh/
[Bruno CLi]: https://docs.usebruno.com/bru-cli/overview

## Usage

```
bun serve <report.json> [port:3000] [--host <address>:127.0.0.1] [--open]
```

| 引数 | 既定 | 説明 |
| ---- | ---- | ---- |
| `port` | `3000` | 待ち受けるポート |
| `--host <address>` | `127.0.0.1` | 待ち受けるアドレス。`--host=<address>` とも書ける |
| `--open` | なし | 起動後にブラウザで開く |

> [!CAUTION]
> 既定ではこのPCからしか開けません。`--host 0.0.0.0` を書くと、同じネットワークの誰もがレポートを読めます。レポートにはリクエスト・レスポンスのヘッダーと本文が載り、トークンや個人情報を含むことがあります。

全インターフェース(`0.0.0.0`・`::` など)で待ち受ける場合を除き、`Host` ヘッダーが `localhost`・`127.0.0.1`・`[::1]`・`--host` の値のどれでもない要求を403で断ります。

## 変更履歴

### v0.1.0

- `bun serve` の既定の待ち受け先を `0.0.0.0` から `127.0.0.1` に変えた
    - 外から読ませたい場合は `--host 0.0.0.0` を書く
- 待ち受け先を替える `--host <address>` を足した
- 知らない `Host` ヘッダーの要求を403で断るようにした

## クイックスタート

```sh
# ビルド
bun ci
bun run build

# 起動
bun serve --open <report.json>  # Bruno の JSONレポート を指定
```

`http://127.0.0.1:3000` がブラウザで開かれます。

## 開発者用コマンド

### 開発時

WebとAPIでそれぞれ起動が必要。

- **Web:** `bun dev` (hot reload)
    - `localhost:5173` にアクセス
- **API**: `bun serve <report.json>`
    - あらかじめ `bun run build` で `dist` 配下を生成しておく必要あり
    - `bun dev` は `/api` を `http://127.0.0.1:3000` へ中継する
    - `bun dev --host` でViteをLANへ公開すると、`bun serve` が既定でも `/api/report` は中継されて外から読める

### 型チェック

```
bun typecheck
```

