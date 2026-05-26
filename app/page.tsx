/**
 * トップページ: 常に /dashboard へリダイレクト。
 * 旧 API リンク集はデプロイ後の偵察対象になるため削除済み (Git 履歴参照)。
 * API 動作確認は認証付きで /api/ads/* を直接叩くこと。
 */
import { redirect } from 'next/navigation';

export default function Home(): never {
  redirect('/dashboard');
}
