# FinanceManager — instruções globais do projeto

Ao finalizar cada pedido, atualize o FinCore no celular do usuário (Motorola Edge 70 Fusion), preservando os dados locais. Siga o [procedimento de atualização por USB](mobile/README.md#atualização-por-usb-no-windows): confirme o aparelho, gere o APK com o mesmo pacote e assinatura e use `adb install -r`. Verifique o sucesso, a hora de atualização e a abertura do aplicativo.

Nunca desinstale o aplicativo, limpe o armazenamento ou sobrescreva os dados para contornar erros. Se o celular estiver indisponível ou não for possível atualizar com segurança, mantenha a instalação intacta e informe a pendência ao usuário.

Registre as decisões e os critérios de aceite no [checklist de validação](docs/VALIDACAO-0.1.0.md). Mantenha os itens em “Aguardando validação” após a entrega técnica. Só marque como feitos/implementados os itens que o usuário validar explicitamente. Testes e instalação não substituem o aceite.
