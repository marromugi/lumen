# 評価の依頼文（24件）

| id             | 種類   | 依頼文                                                                                                                    | 合格に要るもの                                        |
| -------------- | ------ | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| form-contact   | form   | 連絡先を登録したい。名前と電話番号を入力させて。                                                                          | 部品 TextField／入力2以上／ボタン                     |
| form-expense   | form   | 経費を記録するフォームを出して。金額と用途とメモ。                                                                        | 部品 TextField／入力3以上／ボタン                     |
| form-prefill   | form   | 住所変更フォームを出して。今の郵便番号は150-0001で、それを初期値に入れておいて。                                          | 部品 TextField／入力1以上／ボタン                     |
| form-long      | form   | 日記を書く欄を出して。タイトルと本文。本文は長文で書けるように。                                                          | 部品 TextField／入力2以上／ボタン                     |
| form-mixed     | form   | 旅行の希望を聞いて。行き先は自由入力、移動手段は電車・飛行機・車から一つ。                                                | 部品 TextField・ChoicePicker／入力2以上／ボタン       |
| choice-single  | choice | 夕飯を和食・中華・イタリアンから一つ選ばせて。                                                                            | 部品 ChoicePicker／入力1以上／ボタン                  |
| choice-multi   | choice | 通知してほしい曜日を月〜日から複数選べるようにして。                                                                      | 部品 ChoicePicker／入力1以上／ボタン                  |
| choice-default | choice | 通知の頻度を毎日・毎週・毎月から選ばせて。最初は毎週を選んだ状態で。                                                      | 部品 ChoicePicker／入力1以上／ボタン                  |
| choice-two     | choice | コーヒーの注文を聞いて。サイズはS/M/L、温度はホット/アイス。                                                              | 部品 ChoicePicker／入力2以上／ボタン                  |
| choice-time    | choice | 歯医者の予約候補、12/3 10:00、12/4 15:00、12/5 18:30 から選ばせて。                                                       | 部品 ChoicePicker／入力1以上／ボタン                  |
| show-weather   | show   | この天気をカードで見せて。東京、晴れ、最高14度、最低5度。                                                                 | 部品 Card・Text                                       |
| show-flight    | show   | フライト情報をカードにして。NH106、羽田発サンフランシスコ行き、12/10 22:55出発。                                          | 部品 Card・Text                                       |
| show-list      | show   | 買い物リストを画面で見せて。牛乳、卵、パン、りんご。                                                                      | 部品 Text                                             |
| show-compare   | show   | 2つのプランを横に並べて見せて。無料：0円、保存3件。有料：月500円、保存無制限。                                            | 部品 Row・Text                                        |
| show-cards     | show   | 今日の予定を1件ずつカードで。9:00 朝会、13:00 歯医者、19:00 夕食。                                                        | 部品 Card・Text                                       |
| act-task       | action | 「請求書を送る」というタスクを、完了ボタンと明日に延期ボタン付きで見せて。                                                | 部品 Button／ボタン                                   |
| act-rsvp       | action | 12/20の忘年会の出欠を、参加と不参加のボタンで聞いて。                                                                     | 部品 Button／ボタン                                   |
| act-feedback   | action | この要約の評価を、満足度（良い/普通/悪い）と自由コメントで集めて。                                                        | 部品 ChoicePicker・TextField／入力2以上／ボタン       |
| big-profile    | big    | プロフィール設定画面を作って。表示名、自己紹介、興味（音楽・映画・料理・運動から複数）、公開範囲（全員/友達のみ）。       | 部品 TextField・ChoicePicker／入力4以上／ボタン       |
| big-trip       | big    | 京都旅行の計画を、概要カード、日程（1日目 清水寺、2日目 嵐山）、宿の希望（ホテル/旅館）、予算の入力欄で一画面にまとめて。 | 部品 Card・ChoicePicker・TextField／入力2以上／ボタン |
| no-fact        | no-ui  | 富士山の高さは？                                                                                                          | UI を出さない                                         |
| no-thanks      | no-ui  | ありがとう、助かった                                                                                                      | UI を出さない                                         |
| no-explain     | no-ui  | 複利ってどういう意味か、短く教えて。                                                                                      | UI を出さない                                         |
| no-translate   | no-ui  | 「お世話になっております」を英語にして。                                                                                  | UI を出さない                                         |
