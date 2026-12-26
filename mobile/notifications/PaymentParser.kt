package app.fincore.mobile

import java.text.Normalizer

data class Payment(val cents: Long, val kind: String, val method: String,
                   val merchant: String, val card: String, val strong: Boolean)

object PaymentParser {
  private val amount = Regex("""(?i)R\$\s*((?:\d{1,3}(?:[.,]\d{3})+|\d+)[.,]\d{2})(?!\d)""")
  private val ignore = Regex("""\b(codigo|senha|token|otp|autenticacao|verificacao|validacao|seguranca|recusad\w*|negad\w*|falhou|nao|cancelad\w*|pendente|agendad\w*|tentativa|limite|oferta|promocao|ganhe|cashback|emprestimo|cobranca|vencimento|solicitacao|confirme|fatura|disponivel|simule|desconto|declined|failed|pending|verification)\b""")
  fun parse(pkg: String, title: String, body: String): Payment? {
    val raw = (title + " " + body).replace(Regex("""\s+"""), " ").trim()
    val text = Normalizer.normalize(raw, Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "").lowercase()
    if (ignore.containsMatchIn(text) || '?' in raw || "http" in text) return null
    val match = amount.findAll(raw).singleOrNull() ?: return null
    val cents = match.groupValues[1].filter { it in '0'..'9' }.toLongOrNull() ?: return null
    if (cents !in 1L..9007199254740991L) return null
    val wallet = pkg == "com.google.android.apps.walletnfcrel" &&
      Regex("""(?i)R\$[\d.,\s]+(?:with|com|usando)\s""").containsMatchIn(body)
    val pix = Regex("""\bpix\b""").containsMatchIn(text)
    val refund = Regex("""\b(estorno|estornad[oa]|reembolso|devolucao|refund)\b""").containsMatchIn(text)
    val received = Regex("""\b(recebeu|recebi|recebid[oa]|entrou|creditad[oa]|received)\b""").containsMatchIn(text)
    val sent = Regex("""\b(enviou|enviad[oa]|pagou|debitad[oa]|transferiu|sent)\b""").containsMatchIn(text)
    val purchase = Regex("""\b(compra|pagamento|purchase)\b""").containsMatchIn(text)
    val approved = Regex("""\b(aprovad[oa]|realizad[oa]|efetuad[oa]|concluid[oa]|confirmad[oa]|approved)\b""").containsMatchIn(text)
    val incoming = refund || received
    if (incoming && sent || !(wallet || refund || sent || received || purchase && approved || pix)) return null
    val method = when {
      pix -> "pix"
      "credito" in text -> "credit"
      "debito" in text -> "debit"
      else -> ""
    }
    val merchant = when {
      wallet -> title
      else -> Regex("""(?i)\s(?:em|no estabelecimento|para|de|at)\s+([^,;]+)""")
        .find(raw.substring(match.range.last + 1))?.groupValues?.get(1).orEmpty()
    }.substringBefore(" •").substringBefore(" cartão").trim().take(100)
    val card = Regex("""(?:[•·*]{2,}|final\s*)\s*(\d{4})\b""", RegexOption.IGNORE_CASE)
      .find(raw)?.groupValues?.get(1).orEmpty()
    return Payment(cents, if (incoming) "income" else "expense", method, merchant, card,
      !refund && (wallet || purchase && approved && !incoming || pix && (received || sent)))
  }
}
