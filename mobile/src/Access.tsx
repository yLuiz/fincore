import { Brand } from './Brand';
import { FormScroll } from './KeyboardForm';
import { useState, useEffect } from 'react';
import { Text } from 'react-native';
import * as secure from 'expo-secure-store';
import {
  Sheet,
  Card,
  Field,
  Submit,
  styles,
  Loading,
  Button,
  IconButton,
} from './ui';

const key = 'fincore.access.v1';
const sessionKey = 'fincore.session.v1';

export async function endSession() {
  await secure.deleteItemAsync(sessionKey);
}

export type LocalProfile = { email: string; name?: string };
const validEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function ProfileEditor({
  profile,
  close,
  onSaved,
}: {
  profile: LocalProfile;
  close: () => void;
  onSaved: (profile: LocalProfile) => void;
}) {
  const [name, setName] = useState(profile.name ?? '');
  const [email, setEmail] = useState(profile.email);
  const [password, setPassword] = useState('');
  const address = email.trim().toLowerCase();
  const changingEmail = address !== profile.email;
  async function save() {
    const display = name.trim().replace(/\s+/g, ' ');
    if (!display) throw new Error('Informe como quer ser chamado.');
    if (!validEmail.test(address)) throw new Error('Informe um e-mail válido.');
    const raw = await secure.getItemAsync(key);
    const saved = raw && JSON.parse(raw);
    if (!saved || saved.email !== profile.email)
      throw new Error('Reabra o aplicativo e tente novamente.');
    if (changingEmail && saved.password !== password)
      throw new Error('Senha atual incorreta.');
    const next = { name: display, email: address };
    if (changingEmail) await secure.setItemAsync(sessionKey, address);
    try {
      await secure.setItemAsync(key, JSON.stringify({ ...saved, ...next }));
    } catch (error) {
      if (changingEmail) await secure.setItemAsync(sessionKey, profile.email);
      throw error;
    }
    onSaved(next);
    close();
  }
  return (
    <Sheet title="Minha conta" close={close}>
      <Field
        label="Nome de exibição"
        icon="person-outline"
        placeholder="Como quer ser chamado?"
        autoCapitalize="words"
        maxLength={50}
        value={name}
        onChangeText={setName}
      />
      <Field
        label="E-mail de acesso"
        icon="mail-outline"
        placeholder="voce@exemplo.com"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      {changingEmail && (
        <>
          <Text style={styles.hint}>
            Use o novo e-mail no próximo acesso a este aparelho.
          </Text>
          <Field
            label="Senha atual"
            icon="lock-closed-outline"
            placeholder="Confirme sua senha"
            secureTextEntry
            autoCapitalize="none"
            value={password}
            onChangeText={setPassword}
          />
        </>
      )}
      <Submit title="Salvar alterações" submit={save} />
    </Sheet>
  );
}

export function Access({ enter }: { enter: (profile: LocalProfile) => void }) {
  const [creating, setCreating] = useState<boolean>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [failed, setFailed] = useState(false);
  async function load() {
    setFailed(false);
    try {
      const saved = await secure.getItemAsync(key);
      if (saved) {
        const { email: address, name } = JSON.parse(saved);
        if (address && (await secure.getItemAsync(sessionKey)) === address) {
          enter({ email: address, name });
          return;
        }
        setEmail(address);
      }
      setCreating(!saved);
    } catch {
      setFailed(true);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function submit() {
    const address = email.trim().toLowerCase();
    if (!validEmail.test(address) || password.length < 8)
      throw new Error(
        'Informe um e-mail válido e uma senha de pelo menos 8 caracteres.',
      );
    const saved = await secure.getItemAsync(key);
    if (creating && !saved) {
      await secure.setItemAsync(
        key,
        JSON.stringify({ email: address, password }),
      );
    } else {
      const profile = saved && JSON.parse(saved);
      if (
        !profile ||
        profile.email !== address ||
        profile.password !== password
      )
        throw new Error('E-mail ou senha incorretos.');
    }
    await secure.setItemAsync(sessionKey, address);
    enter({ email: address, name: saved ? JSON.parse(saved).name : undefined });
  }
  if (failed)
    return (
      <Button title="Tentar abrir acesso local novamente" onPress={load} />
    );
  if (creating === undefined) return <Loading label="Abrindo o FinCore…" />;
  return (
    <FormScroll
      contentContainerStyle={[
        styles.container,
        {
          flexGrow: 1,
          justifyContent: 'center',
          maxWidth: 460,
          width: '100%',
          alignSelf: 'center',
        },
      ]}
    >
      <Brand large />
      <Text style={styles.hint}>
        {creating
          ? 'Crie seu acesso neste aparelho. Use pelo menos 8 caracteres.'
          : 'Entre para consultar suas finanças.'}
      </Text>
      <Card style={{ gap: 16 }}>
        <Field
          label="E-mail"
          placeholder="voce@exemplo.com"
          icon="mail-outline"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Field
          label="Senha"
          placeholder="Digite sua senha"
          icon="lock-closed-outline"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={!showPassword}
          accessory={
            <IconButton
              icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
              label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              onPress={() => setShowPassword((visible) => !visible)}
            />
          }
          value={password}
          onChangeText={setPassword}
        />
        <Submit
          title={creating ? 'Criar acesso local' : 'Entrar'}
          submit={submit}
        />
      </Card>
      <Text style={styles.hint}>
        Seus dados ficam neste aparelho. Não há recuperação de senha ou backup
        na nuvem.
      </Text>
    </FormScroll>
  );
}
