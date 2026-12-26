"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

// Credenciais mocadas enquanto a API de autenticação não existe.
const MOCK_USER = {
  email: "demo@northfinance.com",
  password: "123456",
}

type Status = "idle" | "loading" | "success" | "error"

export function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [status, setStatus] = useState<Status>("idle")

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus("loading")

    // Simula a latência de uma chamada à API.
    await new Promise((resolve) => setTimeout(resolve, 800))

    const valid =
      email.trim().toLowerCase() === MOCK_USER.email &&
      password === MOCK_USER.password
    setStatus(valid ? "success" : "error")
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Entrar na sua conta</CardTitle>
        <CardDescription>
          Informe seu e-mail e senha para acessar o North Finance.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field data-invalid={status === "error" || undefined}>
              <FieldLabel htmlFor="email">E-mail</FieldLabel>
              <Input
                id="email"
                type="email"
                placeholder="voce@exemplo.com"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={status === "error" || undefined}
              />
            </Field>
            <Field data-invalid={status === "error" || undefined}>
              <div className="flex items-center">
                <FieldLabel htmlFor="password">Senha</FieldLabel>
                <a
                  href="#"
                  className="ml-auto text-sm underline-offset-4 hover:underline"
                >
                  Esqueceu a senha?
                </a>
              </div>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={status === "error" || undefined}
              />
              {status === "error" && (
                <FieldError>E-mail ou senha inválidos.</FieldError>
              )}
            </Field>
            <Field>
              <Button type="submit" disabled={status === "loading"}>
                {status === "loading" ? "Entrando..." : "Entrar"}
              </Button>
              {status === "success" && (
                <FieldDescription className="text-center">
                  Login realizado com sucesso!
                </FieldDescription>
              )}
              <FieldDescription className="text-center">
                Use <strong>{MOCK_USER.email}</strong> /{" "}
                <strong>{MOCK_USER.password}</strong> para testar.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
