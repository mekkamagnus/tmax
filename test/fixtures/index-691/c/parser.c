/* parser.c - a tiny recursive descent expression parser. */
#include <stdio.h>
#include <stdlib.h>
#include "parser.h"

#define TK_END 0
#define TK_NUM 1
#define TK_IDENT 2
#define TK_PLUS 3
#define TK_STAR 4
#define TK_LP 5
#define TK_RP 6
#define TK_BAD 7

typedef struct token {
    int kind;
    double number;
} token_t;

struct parser {
    token_t *tok;
    int pos;
    int depth;
};

int parser_peek(struct parser *p)
{
    return p->tok->kind;
}

void parser_advance(struct parser *p)
{
    p->pos = p->pos + 1;
}

double parser_term(struct parser *p)
{
    double v;

    v = p->tok->number;
    while (parser_peek(p) == TK_STAR) {
        parser_advance(p);
        v = v * p->tok->number;
    }
    return v;
}

double parser_expr(struct parser *p)
{
    double v;

    v = parser_term(p);
    while (parser_peek(p) == TK_PLUS) {
        parser_advance(p);
        v = v + parser_term(p);
    }
    return v;
}

int parse_expression(token_t *tokens, int count, double *out)
{
    struct parser p;

    p.tok = tokens;
    p.pos = 0;
    p.depth = 0;
    if (count < 1) {
        return -1;
    }
    *out = parser_expr(&p);
    return 0;
}
