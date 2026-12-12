# オントロジー、仕様、モックの組み直し（2026-12-12）

2026-12-12 の Grill（`docs/grill/task-agent-11.md`、`task-agent-12.md`）で決めた関係を正として、オントロジー、仕様、モックを組み直すための引き継ぎです。Vega のリポジトリで作業するセッションが、これを読んで直します。

まとめは `docs/vega-objects.md` にあります。食い違うときは、Grill の記録を正とします。

## このフォルダにあるもの

| ファイル | 中身 | 使い方 |
|---|---|---|
| `relations.yaml` | オブジェクトと関係の案 | `docs/ontology/relations.yaml` を丸ごと置き換える。冒頭の凡例のコメントは、いまのものを残す |
| `ontology-changes.yaml` | `terms.yaml` と `enums.yaml` の、変える項目 | 項目ごとに当てはめる。丸ごとの置き換えではない |
| `README.md` | 仕様とモックの直し方 | この文書 |

## これを書いた側が見ていないもの

- `docs/spec.md` は読んでいません。下の節番号は、`terms.yaml` の参照先（「詳細は 3.10」など）から取ったものです。
- モックのコードは見ていません。下のモックの項目は、決定から導いた画面と型の変更です。
- 生成と検査のスクリプトは動かしていません。`relations.yaml` と `ontology-changes.yaml` は、YAML として読めることだけを確かめました。
- `docs/vega-objects.md` は、リポジトリでは `relations.yaml` から関係の表と図を生成します。このリポジトリの外で手で書いた版があるので、生成した結果で上書きしてください。

## 決定の一覧

前の形（`task-agent-10.md` まで）から変わるところです。

| # | 前 | 今回 |
|---|---|---|
| 1 | Connector と Storage は、Instance を起動するときに人が決める | Sandbox の定義が書く。起動するときに、Connector と Storage について人が選ぶものはない |
| 2 | Connector は種類。資格情報は別のオブジェクトで、User が Connector ごとに設定する | Connector は設定済みの接続。名前、種類、資格情報 1 つ、共有先、権限の上限を持つ。同じ種類を複数置ける |
| 3 | 資格情報が「範囲」を持つ | Connector が「共有先」を持つ。値は `自分だけ`、`選んだ User`、`Workspace の全員` |
| 4 | Instance を使える人は、持っている資格情報の範囲の重なり | Sandbox が指す Connector の共有先の重なり。Instance を起動できる人も同じ。Runner を使えることは、前と同じく要る |
| 5 | Task は、必要な Connector と Storage を持ち、Instance と突き合わせる | Task は Sandbox を名前で指す。突き合わせはない。その Sandbox から立ち上げた Instance で動く |
| 6 | Skill と Memory は Instance に明示して付け、後から付け外しできる | Workspace のものが、どの Instance にも届く。使うものは Agent の定義が決める。付け外しの操作はない |
| 7 | 権限は、Instance を起動するときに Connector ごとに選ぶ | Connector が権限の上限を持つ。Sandbox の定義が、その中で権限を付ける |
| 8 | 中断理由 `資格情報の範囲から外された` | `Connector の共有先から外された` |
| 9 | （なし） | バージョンを留めるのは Instance。Task はバージョンを持たない。定義が変わっても、動いている Instance と Task は変わらない |
| 10 | （なし） | Connector は Workspace の User なら誰でも作れる。変えられるのは作った人だけ。消せるのは作った人と Workspace Owner |
| 11 | （なし） | Connector を作った人が Workspace から外れると、その Connector は消える |
| 12 | （なし） | シェルで始めた Task の Agent の欄には、Agent Harness の名前を、定義の名前と見分けられる見た目で出す |

変わらないもの: 主体を置かないこと、Board の Task を操作できる人、共有先から外された人のシェルとターンの扱い、名前のない Agent の定義を置かないこと、Session と Requirement を語にしないこと、Connector が届く範囲は資格情報で見える範囲であること。

## 仕様の直し方

| 節 | 直すこと |
|---|---|
| 1 章 | `terms.yaml` と `relations.yaml` から生成し直す |
| 3.4 Task | Task が Sandbox を指すことを書く。必要な Connector と Storage の並びと、突き合わせの記述を消す。`Backlog` にある間は Sandbox を替えられること、再開は同じ Sandbox から立ち上げた Instance に限ることを書く。シェルで始めた Task の Agent の欄の出し方（決定 12）を書く |
| 3.8 Agent | Skill と Memory は、Workspace のものがすべて届き、定義が使うものを書く、という形に戻す。「Vega が Instance を起動するときに、定義に書いたものを付ける」を消す |
| 3.9 Skill、3.11 Memory | Instance への付け外しの記述を消す |
| 3.10 Connector | 全面的に書き直す。Connector の項目（名前、種類、資格情報、共有先、権限の上限）、作れる人と変えられる人、消したとき、作った人が外れたとき、共有先から外された人の扱いを書く。資格情報を User ごとに設定する記述と、「1 人が同じ Connector に設定できるのは 1 つ」を消す |
| 3.13 Sandbox | 定義に Connector（名前と権限）と Storage（ディレクトリと操作）を書く欄を足す。バージョンの決まり（決定 9）を書く。個人用の Sandbox も Workspace のリポジトリに置くこと、選ぶ画面で起動できるものを先に並べることを書く |
| 3.14 Instance | 起動するときに Connector、資格情報、権限、Storage、Skill、Memory を選ぶ記述を消す。選ぶのは Sandbox（とバージョン）、Runner、名前である。使える人の決まりを決定 4 に替える。新しいバージョンがあることを示す表示を足す |
| 3.17 Vega CLI | `vega instance run` から、Connector、資格情報（`--credential`）、Storage、Skill、Memory の指定を消す。Sandbox のバージョンの指定を残す。`vega task create` に Sandbox の指定があることを確かめる。Connector を作る・変える・消すコマンドを、いまの資格情報のコマンドから組み替える |
| 中断理由の表 | `資格情報の範囲から外された` を `Connector の共有先から外された` に替える |

## モックの直し方

- **型**: `enums.yaml` から `src/ontology/generated.ts` を生成し直す。`CredentialScope` は `ConnectorShare` に、`credential-scope-removed` は `connector-share-removed` になる
- **Connector の画面**: Connector の一覧を、種類の一覧から、作った Connector の一覧に替える。作る画面で、名前、種類、資格情報、共有先、権限の上限を入れる。共有先 `選んだ User` は、Workspace の User の一覧から選ぶ。資格情報だけの設定画面はなくす
- **Sandbox の画面**: 定義の表示に、指している Connector（名前、権限）と Storage を出す。一覧は、自分が起動できるものを先に並べ、起動できないものには理由（どの Connector の共有先に入っていないか）を出す
- **Instance を起動する画面**: Connector、資格情報、Storage、Skill、Memory を選ぶ欄を消す。Sandbox を選ぶと、届く Connector と Storage が読み取り専用で出る
- **Instance の画面**: Skill と Memory の付け外しの操作を消す。立ち上げ元の Sandbox のバージョンと、新しいバージョンがあるかどうかを出す
- **New Task の画面**: Sandbox を選ぶ欄を置く。必要な Connector と Storage を選ぶ欄を消す
- **Task の画面**: 指している Sandbox を出す。`Backlog` にある間は替えられる。シェルで始めた Task の Agent の欄は、Agent Harness の名前を、定義の名前と見分けられる見た目で出し、横に「Agent の定義を作る」を置く
- **データ**: 資格情報のデータを、Connector のデータに組み替える。Instance が持っていた Connector、資格情報、Storage、Skill、Memory を、Sandbox の定義に移すか、消す。Task に Sandbox を持たせる

## まだ決めていないこと

- `failure-kind` の `secrets`（必要な資格情報がなかった）を、Connector が消されたときにも使うか
- 語「バージョン（Agent・Sandbox・Skill）」の定義にある「Task が動き出すときのメインのブランチの中身を使う」を、Sandbox ではどう書くか
- 止まった Task の再開を、同じ Sandbox から立ち上げた Instance に限ること。これは決定から導いたもので、人が問いとして答えたものではない
