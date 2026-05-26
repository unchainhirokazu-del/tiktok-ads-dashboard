/**
 * 全 404 を /dashboard へリダイレクト。
 * ブラウザの戻るボタン等で偶発的に存在しないパスへ来た場合のフォールバック。
 */
import { redirect } from 'next/navigation';

export default function NotFound() {
  redirect('/dashboard');
}
