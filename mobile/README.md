# FinCore mobile 0.1.0

Aplicativo Expo para Android. O [MVP local](../docs/specs/mvp-local.md) não utiliza API nem PostgreSQL.

## Primeiro acesso

Crie um único acesso local com e-mail e senha de oito ou mais caracteres. Em instalações já configuradas, informe a senha para entrar. Use **Mais → Sair** para bloquear o acesso. A sessão continua ativa mesmo ao fechar ou atualizar o app, até você sair.

O acesso fica no SecureStore. Os dados financeiros ficam no SQLite privado do app, sem criptografia adicional do banco. Não há sincronização ou recuperação remota. A importação por arquivo é local. Limpar os dados ou desinstalar pode apagar todo o histórico. Use dados de teste.

## Validação

1. Em **Mais → Cadastros**, crie uma conta, uma categoria de receita e outra de despesa.
2. Registre uma movimentação, abra o extrato e confira a correção e o histórico. Siga o [roteiro de saldos](../docs/specs/mvp-local.md).
3. Em **Planejar**, crie um orçamento, atribua uma despesa a ele e confira o saldo restante. Crie uma meta em conta livre e teste aportes e retiradas.
4. Encerre o processo, reabra offline e confira as informações sem repetir o login.

## Desenvolvimento

Com Node 22.21, execute em mobile:

~~~powershell
npm ci
npm test
npm run typecheck
npm start
~~~

Para gerar um APK local independente do Metro com o SDK Android instalado:

~~~powershell
npx expo prebuild --platform android --no-install
Set-Location android
$env:NODE_ENV='production'
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a '-Pandroid.enableMinifyInReleaseBuilds=false' '-Pandroid.enableShrinkResourcesInReleaseBuilds=false'
~~~

O APK de teste usa a chave de desenvolvimento. Não distribuir em loja. Atualizações locais devem manter o identificador e a assinatura, sem desinstalar.


## Atualização por USB no Windows

No aparelho, autorize a depuração USB para o computador. Após compilar, execute na pasta android. Salve antes qualquer formulário aberto: a instalação pode encerrar o processo.

~~~powershell
$adb = Join-Path $env:ANDROID_HOME 'platform-tools/adb.exe'
& $adb devices -l
$serial = Read-Host 'Serial do aparelho listado como device'
& $adb -s $serial shell getprop ro.product.model
& $adb -s $serial shell dumpsys package app.fincore.mobile | Select-String 'versionName|lastUpdateTime'
~~~

Confira o modelo antes de continuar. Use a mesma assinatura e o pacote app.fincore.mobile. Para o Motorola use arm64-v8a. Para incluir também o emulador x86_64, use o argumento '-PreactNativeArchitectures=arm64-v8a,x86_64' na compilação.

~~~powershell
$apk = Resolve-Path './app/build/outputs/apk/release/app-release.apk'
& $adb -s $serial install -r $apk.Path
if ($LASTEXITCODE -ne 0) { throw 'Falha na atualização. Preserve a instalação existente.' }
& $adb -s $serial shell am start -W -n app.fincore.mobile/.MainActivity
& $adb -s $serial shell dumpsys package app.fincore.mobile | Select-String 'versionName|lastUpdateTime'
~~~

O parâmetro -r mantém os dados da instalação. Confira Success e a hora de atualização, pois diferentes builds podem usar a mesma versão. Confirme sessão, saldos e histórico. Se a assinatura for incompatível, recupere a chave usada anteriormente. **Não desinstale nem limpe os dados para contornar erros.** O procedimento não cria backup.

No Windows, o [plugin de caminhos curtos](withShortCmakePaths.js) reduz o comprimento dos caminhos gerados para CMake/Ninja. Se houver erro de caminho longo, confira se o prebuild aplicou o plugin. Veja também o [checklist de regressão](../docs/VALIDACAO-0.1.0.md).


## Importar extrato

Em Mais → Importar extrato, selecione CSV ou OFX em reais (até 1 MiB e 5.000 registros por conta). Confira a conta do app, o separador, a data e as colunas do CSV ou a conta do OFX. Use o saldo anterior ao período como abertura, não o saldo final do extrato. Linhas anteriores à abertura ficam inválidas.

Preparar o lote não cria lançamentos. Revise cada linha: vincule uma movimentação existente, crie uma receita ou despesa categorizada ou descarte com motivo. Transferências devem ser registradas em Lançar e vinculadas. A lista de lotes permite retomar a revisão. O app persiste os registros interpretados e decisões, não o arquivo bruto. Um lote idêntico na mesma conta é reaberto. Em extratos sobrepostos sem identificador confiável, confira os candidatos por data, valor e direção antes de criar uma movimentação.
