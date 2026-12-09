# MinhaElétrica

Ferramenta web gratuita para **dimensionar cabos e proteções de instalações elétricas residenciais** no Rio de Janeiro, seguindo a **ABNT NBR 5410** e o padrão de atendimento da **Light (RECON-BT)**. Feita para eletricistas e técnicos em eletrotécnica, com linguagem direta e foco no uso em obra, inclusive no celular.

**Demo:** https://allison7z.github.io/minhaeletrica/

**Repositório:** https://github.com/allison7z/minhaeletrica

## Funcionalidades

- **Circuito Rápido:** informe tipo de serviço (instalação do zero ou reforma), sistema, tipo de circuito, potência (W ou VA) ou corrente (A), fator de potência, método de instalação, agrupamento e distância. O resultado aparece na hora: seção do cabo (mm²), disjuntor (polos, corrente e curva), necessidade de IDR 30 mA, DPS e queda de tensão com limite de 4%.
- **Quadro Completo (QDC):** cadastro, edição e exclusão de circuitos do quadro, com os dados salvos no próprio navegador.
- **Balanceamento automático de fases:** F1, F2 e F3 conforme o sistema (monofásico 127 V, bifásico 220/127 V ou trifásico 220/127 V), com carga por fase e percentual de desequilíbrio.
- **Demanda e entrada Light (RECON-BT):** carga instalada, demanda estimada, categoria de atendimento sugerida, disjuntor geral, IDR, DPS, barramento e módulos DIN com reserva de 20%.
- **Lista de materiais:** metragem de cabos por bitola e cor (vermelho para fases, azul-claro para neutro, verde para PE) e disjuntores para compra.
- **Diagrama SVG estilo blueprint:** trilhos DIN, geral, DPS, IDR, pente, barramentos N e PE, fios com anilhas F1, F2, F3, N e PE, e inspeção rápida ao tocar em um disjuntor.
- **Exportação para WhatsApp:** botão "Enviar no WhatsApp" no Circuito Rápido e no QDC, que abre o WhatsApp com o resumo já preenchido.

## Padrão técnico (RJ / Light)

- Sistemas: monofásico 127 V, bifásico 220/127 V e trifásico 220/127 V.
- Cores dos condutores: fase em vermelho com anilhas F1, F2 e F3, neutro em azul-claro e proteção/terra (PE) em verde.

## Premissas dos cálculos

- Cobre, isolação PVC 70 °C, temperatura ambiente de 30 °C.
- Capacidade de condução (métodos A1, B1 e D) e fatores de agrupamento baseados na NBR 5410.
- Queda de tensão com resistividade conservadora, sem reatância, limite de 4%.
- Fatores de demanda e limites de categoria são de referência. As regras vigentes da Light prevalecem.

> **Aviso:** é uma ferramenta de apoio. Confira sempre a norma, o projeto e as exigências da concessionária, faça a vistoria em campo e conte com profissional habilitado. Veja `termos.html`.

## Estrutura do projeto

```
minhaeletrica/
├── index.html         calculadora (Circuito Rápido e QDC)
├── sobre.html         sobre o projeto
├── privacidade.html   política de privacidade
├── termos.html        termos de uso e isenção de responsabilidade
├── css/
│   └── styles.css     ajustes de estilo (tema grafite, âmbar e azul técnico)
├── js/
│   └── app.js         tabelas, cálculos, QDC, diagrama SVG e exportação
├── README.md
└── LICENSE
```

## Tecnologias

Site estático: HTML5, Tailwind CSS via CDN e JavaScript puro. Sem Node.js, npm ou build.

## Como usar e publicar

- **Repositório:** https://github.com/allison7z/minhaeletrica
- **Local:** abra o `index.html` no navegador.
- **GitHub Pages:** envie os arquivos para o repositório e ative o Pages na branch principal (pasta raiz). Os nomes de arquivos e pastas devem ficar **em minúsculas**, pois o GitHub Pages diferencia maiúsculas de minúsculas.

## Privacidade

Tudo roda no navegador. Os circuitos do QDC ficam apenas no `localStorage` do seu dispositivo, e nenhum dado pessoal é enviado a servidor. Detalhes em `privacidade.html`.

## Contato

Allison Jardelino: allison.j.batista@gmail.com

## Licença

Distribuído sob a licença MIT. Veja o arquivo `LICENSE`.
