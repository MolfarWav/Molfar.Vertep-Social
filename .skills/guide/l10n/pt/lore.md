<!-- source: 53ca93c34695 -->
# Social: Lore

Lore é aquilo de que seu mundo é feito: a cidade, suas regras e facções, e a vida privada de cada personagem. Você escreve isso como entradas curtas. Quando você joga uma cena ou escreve no Messenger, o modelo recebe as entradas que se encaixam no lugar e no que está sendo dito, então o café é o mesmo café toda vez. Abra com "Mais" no pé da barra lateral, depois "Lore" (no celular: o bloco "Lore" em "Mais").

Lore não é um registro do que aconteceu. O que as personagens disseram nos chats, as notas que o Messenger guarda e os resumos das cenas ficam onde estão. Lore é a parte que você escreve e que muda devagar.

## Dois livros

- **Mundo** é um livro só, compartilhado por todos numa cena: a cidade, suas leis, uma guilda, uma enchente três primaveras atrás.
- **Personagem** é um livro próprio para cada personagem. Só aquela personagem o conhece. Numa cena com várias personagens, cada uma recebe apenas o próprio livro, e o prompt diz isso; as entradas de outra personagem nunca são colocadas sob o nome dela. Escolha a personagem no topo da aba. O mesmo livro aparece no perfil da personagem, em **Vida**, aba **Livro da vida**, ao lado das semanas que a personagem lembra; o **Abrir no Lore** de lá traz você até aqui com essa personagem escolhida.

Cada aba mostra quantas entradas tem. Aperte "Nova entrada" (na barra de título; no celular, na página) para escrever uma. Cada entrada é um cartão com uma faixa na cor do seu tipo, suas chaves como etiquetas e seu texto (os longos dobram: "Mais"). Os botões de um cartão: **Editar** (a janela), **Desligar** (mantida, mas ninguém lê; aperte de novo para ligar), **Lembrar sempre** (fixa como o interruptor "Sempre") e **Apagar** (pergunta antes). Uma caixa de busca procura nos títulos, nos textos e nas palavras-chave; as pílulas acima da lista filtram por tipo e mostram quantas entradas cada tipo tem.

## Uma entrada

- **Título** (60 caracteres) e **tipo**: lugar, bairro, facção, evento, regra ou outro. O tipo é um rótulo para você, exceto para um evento, que tem um horário (veja Eventos abaixo).
- **O que é verdade**: fatos simples na terceira pessoa, até 1000 caracteres (aumente isso em Configurações > Lore). O modelo os lê como contexto, nunca como ordens; colchetes angulares e tags são cortados.
- **Sempre ativa**: a entrada entra em toda cena. Mantenha poucas.
- **Palavras-chave** (até doze): a entrada entra quando uma delas é dita nas últimas três linhas da cena. Uma palavra-chave pode ser uma frase; cada palavra dela precisa estar lá. Terminações não importam ("gate" encontra "gates", "зона" encontra "зоні"). Escreva as palavras-chave em inglês e em cada idioma escolhido em Configurações > Lore.
- **Onde se aplica**: bairros e lugares da cidade. A entrada entra quando a cena está num desses lugares, ou em qualquer ponto de um desses bairros.
- **Ativa**: desligada mantém a entrada, mas as cenas a pulam.
- **Privada** (só no livro do mundo): nunca mostrada ao fórum, aos clubes ou às mensagens que as personagens escrevem umas às outras. Cenas e o Messenger a leem de qualquer forma.

## O que uma cena lê

Quando você entra, e de novo a cada turno, a cena escolhe entradas nesta ordem até seu espaço encher: as sempre ativas, depois as ligadas a este lugar, depois as ligadas a este bairro, depois as cuja palavra-chave foi dita. As entradas do mundo entram uma vez, sob o lugar. As entradas próprias de uma personagem entram no bloco daquela personagem. Uma entrada que não cabe é pulada e uma menor ainda pode entrar. O roteiro de uma cena é escrito só a partir do lugar (seu nome e sua linha); um turno também lê as últimas três linhas.

O espaço é em caracteres, definido em Configurações > Lore: sempre ativas 2500, roteiro de uma cena 6000, turno de uma cena 4000, resposta do Messenger 3000, post de fórum 2000, mensagem de clube 2000, mensagem entre personagens 2000, uma entrada 1000. São tetos, não metas: aumente se entradas ficarem de fora.

## O que o Messenger lê

Toda resposta de uma personagem no Messenger, e toda mensagem que ela escreve primeiro, recebe o mesmo tipo de entradas: o livro do mundo e o livro próprio daquela personagem, nunca o de outra. A ordem é a mesma (sempre ativas, lugar, bairro, palavras-chave), e as palavras-chave são procuradas nas últimas três mensagens do chat, suas e dela. O lugar e o bairro contam só quando "Dizer à personagem onde ela está" está ligado em Configurações > Messenger; senão uma entrada de lugar entregaria onde a personagem está. A personagem recebe os fatos do mundo como contexto para se apoiar e os próprios fatos como coisas que só ela sabe.

## Mais sobre este local

O formulário de um lugar e o formulário de um bairro na Cidade têm um campo "Mais sobre este local". O que você escreve ali é guardado como uma entrada do livro do mundo, ligada àquele lugar ou bairro, e aparece na janela do Lore como qualquer outra. Limpe o campo para remover a entrada.

## Configurações

Configurações > Lore tem um interruptor (desligado: nada lê lore), os idiomas das palavras-chave (inglês está sempre ligado; adicione ucraniano ou russo) e os tamanhos acima. Na primeira vez que você abre a janela do Lore, o idioma do app é escolhido para você. Começar de novo tem uma parte "Lore" que apaga todas as entradas; apagar as personagens leva os livros delas e deixa o livro do mundo.

## Eventos

Uma entrada do tipo **evento** pode ter uma janela de tempo: quando começa e quando termina. O estado dela segue o relógio: planejado antes de começar, acontecendo agora enquanto dura, encerrado depois. Você também pode fixar o estado manualmente.

- Um evento **planejado** ainda não é lido por ninguém: ele não aconteceu.
- Um evento que está **acontecendo agora**, ou terminou nos últimos três dias, é contado em todo prompt como uma entrada sempre ativa, marcado como acontecendo agora ou recentemente.
- Um evento **antigo** é encontrado só pelo lugar, trimestre ou palavras-chave, como qualquer outra entrada. Depois que termina, você pode dar a ele uma linha, "O que aconteceu": essa linha é contada em vez do texto longo. Você não precisa escrevê-la: quando um evento termina e não tem linha, o modelo propõe uma (ela aparece em Sugestões, e você pode editá-la antes de aceitar).
- **Quem sabe disso**: deixe vazio e todos sabem. Nomeie alguns personagens e só eles são contados; numa cena com vários personagens o prompt diz quem sabe.

O modelo para a linha proposta é escolhido em Configurações > Modelos, "Lore" (vazio: o modelo do Messenger).

### Eventos que acontecem sozinhos

Na aba Mundo, **Regras de evento...** abre o executor do mundo. Uma regra é um evento escrito por você (um título e um texto) com uma chance por dia, as horas em que pode cair, um trimestre e lugar opcionais, e quem o viu (vazio: todos). A cada dia o executor rola os dados para cada regra ativa; quando acerta, o evento é escrito no log num horário dentro das suas horas. Todos então o conhecem como notícia do mundo: contado como uma entrada sempre ativa por três dias, depois encontrado por lugar, trimestre ou palavras-chave. O log é listado sob as entradas do livro do mundo, somente leitura, e os eventos mais recentes ficam na janela de regras, onde você pode remover um. Nenhum modelo escreve esses eventos: as palavras são suas.

- No máximo um evento por regra e por dia. Uma regra salva ao meio-dia não registra um evento das 9:00.
- **Acontecer agora** no formulário de uma regra escreve o evento na hora; não gasta a rolagem do dia.
- Enquanto Configurações > Lore estiver desligado, o executor não escreve nada. Limpe tudo com "Recomeçar" > Lore.
- Uma regra só é usada enquanto o app está aberto: um evento cuja hora passou enquanto ele estava fechado é escrito quando ele abre, com o horário que era previsto.

## Sugestões

Quando uma cena termina, ou quando um chat se dobra na nota de memória do personagem, o modelo pode propor uma entrada de lore (e, quando um evento termina, uma linha do que aconteceu com ele): algo sobre o mundo, ou sobre a própria vida de um personagem, que a cena ou o chat deixou claro. Uma cena pode propor até duas, uma dobra uma. Elas esperam na terceira aba, **Sugestões**, e nada nelas é lido por ninguém até você aceitar.

Um cartão mostra a entrada, de qual livro ela é (o mundo, ou o de um personagem), de onde veio e, se corrige uma entrada que você tem, qual. **Aceitar** cria a entrada como está. **Editar antes** abre o formulário da entrada: mude o texto, as palavras-chave ou onde ela se aplica, e para a sugestão de um personagem você pode colocá-la no livro do mundo. **Recusar** descarta, e o mesmo título não é proposto de novo. Uma entrada feita assim é marcada como escrita pelo modelo. Uma sugestão que corrige uma entrada reescreve essa entrada e mantém as configurações dela.

Até trinta esperam ao mesmo tempo; um modelo que propõe com a caixa cheia é ignorado. Configurações > Lore tem um interruptor, "Os modelos podem sugerir entradas"; desligado, nada novo é pedido.

## Ainda não construído

O diário da Vida, as histórias e o jornal não leem lore. Nada é importado do Roleplay: a carta de Roleplay de um personagem nunca é lida para lore.
