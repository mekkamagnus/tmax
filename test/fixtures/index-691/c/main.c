/*
 * main.c - the command line of the demo program.
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "list.h"
#include "parser.h"

#define MAX_ARGS 16

static void usage(const char *program)
{
    fprintf(stderr, "usage: %s [expression ...]\n", program);
    fprintf(stderr, "       %s --count N\n", program);
}

static int run_count(int n)
{
    list_t *list = list_new();
    int i;
    int sum = 0;
    for (i = 1; i <= n; i++) {
        list_push(list, i);
    }
    while (list_length(list) > 0) {
        int value = 0;
        list_pop(list, &value);
        sum += value;
    }
    printf("%d\n", sum);
    list_free(list);
    return 0;
}

static int run_expression(const char *src)
{
    double value = 0;
    if (parse_expression(src, &value) != 0) {
        fprintf(stderr, "cannot parse: %s\n", src);
        return 2;
    }
    printf("%g\n", value);
    return 0;
}

int main(int argc, char **argv)
{
    int i;
    if (argc == 3 && strcmp(argv[1], "--count") == 0) {
        return run_count(atoi(argv[2]));
    }
    if (argc == 2 && strcmp(argv[1], "--help") == 0) {
        usage(argv[0]);
        return 0;
    }
    if (argc < 2 || argc > MAX_ARGS) {
        usage(argv[0]);
        return 1;
    }
    for (i = 1; i < argc; i++) {
        int code = run_expression(argv[i]);
        if (code != 0) {
            return code;
        }
    }
    return 0;
}
