package app.fincore.mobile

fun main() {
  val wallet = PaymentParser.parse("com.google.android.apps.walletnfcrel",
    "IFD*TAPAJOS COMERCIO D", "R$50.09 with Nubank Mastercard Gold ··7929")
  check(wallet?.cents == 5009L && wallet.card == "7929" && wallet.strong && wallet.method == "")
  val nu = PaymentParser.parse("nu", "Compra no crédito aprovada",
    "Compra de R$ 50,09 APROVADA em IFD*TAPAJOS COMERCIO D")
  check(nu?.method == "credit" && nu.cents == wallet.cents && nu.merchant == wallet.merchant)
  // Illustrative formats, not a guarantee of each bank's current wording.
  for (bank in listOf("Inter","PicPay","Mercado Pago","Itaú","Outro banco")) {
    val income = PaymentParser.parse(bank,"Pix recebido","Você recebeu R$ 1.234,56 de Maria")
    check(income?.kind == "income" && income.cents == 123456L && income.merchant == "Maria")
    val outgoing = PaymentParser.parse(bank,"Pix enviado","Você enviou R$ 20,00 para João")
    check(outgoing?.kind == "expense" && outgoing.merchant == "João")
  }
  check(PaymentParser.parse("bank","Estorno","Estorno de R$ 12,00")?.strong == false)
  for (title in listOf("Compra negada","Compra recusada","Código para Pix","Pix pendente",
    "Oferta Pix","Compra não aprovada","Senha de segurança","Pix agendado","Pix recebido R$ 3,00")) {
    check(PaymentParser.parse("bank",title,"R$ 20,00") == null) { title }
  }
  println("PaymentParser checks passed")
}
