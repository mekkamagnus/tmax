/*
 * list.c - a singly linked list of integers.
 */
#include <stdlib.h>
#include <assert.h>
#include "list.h"

#define LIST_MAGIC 0x4c495354

typedef struct node {
    int value;
    struct node *next;
} node_t;

struct list {
    unsigned long magic;
    node_t *head;
    size_t length;
};

list_t *list_new(void)
{
    list_t *list = malloc(sizeof *list);
    if (list == NULL) {
        return NULL;
    }
    list->magic = LIST_MAGIC;
    list->head = NULL;
    list->length = 0;
    return list;
}

static int check(const list_t *list)
{
    return list != NULL && list->magic == LIST_MAGIC;
}

int list_push(list_t *list, int value)
{
    node_t *node;
    if (!check(list)) {
        return -1;
    }
    node = malloc(sizeof *node);
    if (node == NULL) {
        return -1;
    }
    node->value = value;
    node->next = list->head;
    list->head = node;
    list->length++;
    return 0;
}

int list_pop(list_t *list, int *out)
{
    node_t *node;
    if (!check(list) || list->head == NULL) {
        return -1;
    }
    node = list->head;
    list->head = node->next;
    list->length--;
    if (out != NULL) {
        *out = node->value;
    }
    free(node);
    return 0;
}

size_t list_length(const list_t *list)
{
    return check(list) ? list->length : 0;
}

void list_free(list_t *list)
{
    node_t *node;
    node_t *next;
    if (!check(list)) {
        return;
    }
    for (node = list->head; node != NULL; node = next) {
        next = node->next;
        free(node);
    }
    free(list);
}
